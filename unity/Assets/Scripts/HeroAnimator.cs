using UnityEngine;
using UnityEngine.Animations;
using UnityEngine.Playables;

namespace Scheherazade
{
    /// Joue repos, marche et course sur la même phase, puis pose les pieds au sol.
    [RequireComponent(typeof(Animator))]
    public class HeroAnimator : MonoBehaviour
    {
        public AnimationClip idle, walk, run, jump;
        public HeroController hero;
        public LayerMask ground = 1 | 1 << 8;               // couche 8 : les vraies marches, pour les pieds seulement
        public float ankleHeight = 0.112f;

        /// Glissement moyen du pied d'appui, en cm/s, affiché par le compteur de test.
        public float SlipCmPerSecond { get; private set; }

        class Leg
        {
            public Transform hip, knee, foot;
            public readonly FootLock hold = new FootLock();
            public Vector3 last, target; public bool wasLocked; public float lift;
        }

        readonly GaitSolver gait = new GaitSolver();
        readonly Leg[] legs = { new Leg(), new Leg() };
        PlayableGraph graph; AnimationMixerPlayable mixer; AnimationClipPlayable[] clips;
        float idleTime, i, w, r, air, drop;

        void OnEnable()
        {
            var animator = GetComponent<Animator>(); animator.applyRootMotion = false;
            graph = PlayableGraph.Create("Voyageur"); graph.SetTimeUpdateMode(DirectorUpdateMode.GameTime);
            mixer = AnimationMixerPlayable.Create(graph, 4);
            clips = new[] { AnimationClipPlayable.Create(graph, idle), AnimationClipPlayable.Create(graph, walk), AnimationClipPlayable.Create(graph, run), AnimationClipPlayable.Create(graph, jump != null ? jump : run) };
            for (int k = 0; k < 4; k++) { clips[k].SetSpeed(0); graph.Connect(clips[k], 0, mixer, k); }
            AnimationPlayableOutput.Create(graph, "Voyageur", animator).SetSourcePlayable(mixer);
            mixer.SetInputWeight(0, 1); graph.Play();
            Bind(legs[0], "Left"); Bind(legs[1], "Right");
        }

        void OnDisable() { if (graph.IsValid()) graph.Destroy(); }

        void Bind(Leg leg, string side)
        {
            foreach (var t in GetComponentsInChildren<Transform>())
            {
                if (t.name == side + "UpLeg") leg.hip = t;
                else if (t.name == side + "Leg") leg.knee = t;
                else if (t.name == side + "Foot") leg.foot = t;
            }
        }

        void Update()
        {
            float dt = Time.deltaTime;
            gait.Step(hero.Speed, dt); idleTime += dt;
            // Fondu court entre les allures : les poids ne sautent jamais d'une image à l'autre.
            float k = 1 - Mathf.Exp(-dt / 0.07f);
            i = Mathf.Lerp(i, gait.Idle, k); w = Mathf.Lerp(w, gait.Walk, k); r = Mathf.Lerp(r, gait.Run, k);
            air = Mathf.MoveTowards(air, hero.Airborne > 0 ? 1 : 0, dt / (hero.Airborne > 0 ? 0.09f : 0.14f));
            float sum = Mathf.Max(i + w + r, 1e-4f) / (1 - air + 1e-5f);
            mixer.SetInputWeight(0, i / sum); mixer.SetInputWeight(1, w / sum); mixer.SetInputWeight(2, r / sum); mixer.SetInputWeight(3, air);
            // Clip de saut : appel, montée, chute. Sans clip, une foulée de course suspendue.
            clips[3].SetTime(jump != null ? Mathf.Min(hero.Airborne, jump.length * 0.98f) : run.length * 0.12f);
            clips[0].SetTime(Mathf.Repeat(idleTime, idle.length));
            clips[1].SetTime(gait.Phase * walk.length); clips[2].SetTime(gait.RunPhase * run.length);
        }

        void LateUpdate()
        {
            float dt = Time.deltaTime;
            if (dt <= 0) return;
            float need = 0;
            for (int s = 0; s < 2; s++)
            {
                Leg leg = legs[s];
                if (leg.hip == null || leg.knee == null || leg.foot == null) continue;
                Vector3 want = leg.foot.position;
                float floor = transform.position.y;
                // Le sol sous la cheville et sous la pointe : dans un escalier, la botte se pose sur la marche la plus haute des deux.
                Vector3 at = leg.hold.Where(want); float under = Mathf.Max(Under(at, floor), Under(at + transform.forward * 0.18f, floor)); if (under > -99) floor = under;
                if (air > 0.01f) { leg.hold.Reset(); leg.wasLocked = false; continue; }      // en l'air, les pieds sont libres
                leg.target = leg.hold.Solve(want, gait.Planted(s), floor + ankleHeight, dt);
                // En l'air, le pied passe au-dessus du nez de marche au lieu de le traverser.
                float missing = leg.hold.Locked ? 0 : Mathf.Max(floor + ankleHeight - leg.target.y, 0);
                leg.lift = Mathf.Lerp(leg.lift, missing, 1 - Mathf.Exp(-dt / (missing > leg.lift ? 0.025f : 0.06f))); leg.target.y += leg.lift;
                if (!leg.hold.Locked) continue;
                // Jambe trop courte pour rester posée : le bassin descend un peu, sinon le pied serait traîné.
                float length = (Vector3.Distance(leg.hip.position, leg.knee.position) + Vector3.Distance(leg.knee.position, leg.foot.position)) * 0.995f;
                Vector3 gap = leg.target - leg.hip.position; float across = gap.x * gap.x + gap.z * gap.z;
                need = Mathf.Max(need, -gap.y - Mathf.Sqrt(Mathf.Max(length * length - across, 0)));
            }
            drop = Mathf.Lerp(drop, Mathf.Min(need, 0.16f), 1 - Mathf.Exp(-dt / (need > drop ? 0.015f : 0.12f)));
            if (air > 0.01f) { drop = 0; return; }
            if (drop > 0.0005f && legs[0].hip != null) legs[0].hip.parent.position += Vector3.down * drop;
            for (int s = 0; s < 2; s++)
            {
                Leg leg = legs[s];
                if (leg.hip == null || leg.knee == null || leg.foot == null) continue;
                Quaternion footRotation = leg.foot.rotation;
                TwoBone(leg, leg.target, transform.forward);
                leg.foot.rotation = footRotation;
                if (leg.hold.Locked && leg.wasLocked)
                {
                    Vector3 d = leg.foot.position - leg.last; d.y = 0;
                    SlipCmPerSecond = Mathf.Lerp(SlipCmPerSecond, d.magnitude / dt * 100, 0.05f);
                }
                leg.last = leg.foot.position; leg.wasLocked = leg.hold.Locked;
            }
        }

        float Under(Vector3 p, float feet)
        {
            return Physics.Raycast(new Vector3(p.x, feet + 0.45f, p.z), Vector3.down, out RaycastHit hit, 0.9f, ground, QueryTriggerInteraction.Ignore) ? hit.point.y : -100;
        }

        /// Cinématique inverse à deux os : la cheville atteint la cible, le genou reste vers l'avant.
        static void TwoBone(Leg leg, Vector3 target, Vector3 forward)
        {
            Vector3 a = leg.hip.position, b = leg.knee.position, c = leg.foot.position;
            float ab = Vector3.Distance(a, b), bc = Vector3.Distance(b, c);
            Vector3 dir = target - a; float reach = Mathf.Clamp(dir.magnitude, 0.05f, (ab + bc) * 0.999f);
            dir.Normalize();
            // Le genou garde le côté qu'il a dans l'animation, tourné avec la jambe : levée haut, elle ne se plie pas à l'envers.
            Vector3 before = (c - a).normalized, pole = Vector3.ProjectOnPlane(b - a, before), ahead = Vector3.ProjectOnPlane(forward, before);
            if (pole.sqrMagnitude < 1e-5f || Vector3.Dot(pole, ahead) < 0) pole = ahead;
            pole = Vector3.ProjectOnPlane(Quaternion.FromToRotation(before, dir) * pole, dir);
            pole.Normalize();
            float cos = Mathf.Clamp((ab * ab + reach * reach - bc * bc) / (2 * ab * reach), -1, 1);
            Vector3 knee = a + dir * (ab * cos) + pole * (ab * Mathf.Sqrt(1 - cos * cos));
            leg.hip.rotation = Quaternion.FromToRotation(b - a, knee - a) * leg.hip.rotation;
            leg.knee.rotation = Quaternion.FromToRotation(leg.foot.position - leg.knee.position, a + dir * reach - leg.knee.position) * leg.knee.rotation;
        }
    }
}
