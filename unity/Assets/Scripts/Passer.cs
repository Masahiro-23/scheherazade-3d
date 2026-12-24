using UnityEngine;
using UnityEngine.Animations;
using UnityEngine.Playables;

namespace Scheherazade
{
    /// Un passant : il suit son trajet, s'arrête un instant au bout, et contourne le héros s'il est sur son chemin.
    [RequireComponent(typeof(Animator))]
    public class Passer : MonoBehaviour
    {
        public AnimationClip idle, walk;
        public Transform hero, mover;                     // mover : l'objet déplacé, parent du corps animé
        public Vector3[] route = new Vector3[0];
        public Traffic lights;                            // renseigné si le trajet traverse la rue : il attend le feu
        public LayerMask ground = 1;
        public float speed = 1.15f, stride = 1.35f;      // la foulée suit la distance parcourue : les pieds ne patinent pas

        PlayableGraph graph; AnimationMixerPlayable mixer; AnimationClipPlayable stand, step;
        int next = 1; bool crossing; float pause, pace, phase, clock, aside;

        void OnEnable()
        {
            var animator = GetComponent<Animator>(); animator.applyRootMotion = false; animator.cullingMode = AnimatorCullingMode.CullCompletely;
            graph = PlayableGraph.Create(name); mixer = AnimationMixerPlayable.Create(graph, 2);
            stand = AnimationClipPlayable.Create(graph, idle); step = AnimationClipPlayable.Create(graph, walk);
            stand.SetSpeed(0); step.SetSpeed(0); graph.Connect(stand, 0, mixer, 0); graph.Connect(step, 0, mixer, 1);
            AnimationPlayableOutput.Create(graph, name, animator).SetSourcePlayable(mixer); mixer.SetInputWeight(0, 1); graph.Play();
            clock = Random.value * 10;
        }

        static bool OnPavement(Vector3 p) { float x = Mathf.Abs(p.x); return x > 4.75f && x < 6.75f; }

        void OnDisable() { if (graph.IsValid()) graph.Destroy(); }

        void Update()
        {
            float dt = Time.deltaTime, want = 0; clock += dt;
            if (route.Length > 1)
            {
                Vector3 d = route[next] - mover.position; d.y = 0;
                if (pause > 0) pause -= dt;
                else if (lights != null && pace < 0.01f && !crossing) { if (lights.TimeToCross > 9) crossing = true; }
                else if (d.magnitude < 0.15f) { next = (next + 1) % route.Length; pause = 1 + Random.value * 4; crossing = false; }
                else
                {
                    Vector3 h = hero.position - mover.position; h.y = 0;
                    if (h.magnitude < 2.2f && Vector3.Dot(h, d) > 0)
                    {
                        // Il s'écarte du côté où il y a de la place, sans quitter le trottoir.
                        Vector3 right = Vector3.Cross(Vector3.up, d.normalized); float across = Vector3.Dot(h, right);
                        if (aside == 0) { aside = across > 0 ? -1 : 1; if (lights == null && !OnPavement(mover.position + right * (aside * 0.7f))) aside = -aside; }
                        d = d.normalized + right * (aside * 1.6f * Mathf.Clamp01((2.2f - h.magnitude) / 0.9f));
                    }
                    else aside = 0;
                    bool blocked = h.magnitude < 0.8f && Vector3.Dot(h, d) > 0;
                    mover.rotation = Quaternion.RotateTowards(mover.rotation, Quaternion.LookRotation(d), 200 * dt);
                    if (!blocked) want = speed * Mathf.Clamp01(Vector3.Dot(mover.forward, d.normalized));
                }
            }
            pace = Mathf.MoveTowards(pace, want, 3 * dt); mover.position += mover.forward * (pace * dt);
            // Trop près : il fait un pas de côté pour laisser passer le héros, même s'il était arrêté.
            Vector3 gap = mover.position - hero.position; float tall = Mathf.Abs(gap.y); gap.y = 0; float room = gap.magnitude;
            if (route.Length > 1 && tall < 1 && room > 0.05f && room < 1)
            {
                Vector3 to = mover.position + gap / room * (Mathf.Min(1.4f, (1 - room) * 4) * dt);
                if (lights != null || OnPavement(to)) mover.position = to;
            }
            // Trottoir ou chaussée : il garde les pieds à la hauteur du sol.
            if (pace > 0.01f && Physics.Raycast(mover.position + Vector3.up * 0.6f, Vector3.down, out RaycastHit hit, 1.2f, ground, QueryTriggerInteraction.Ignore))
            { Vector3 p = mover.position; p.y = Mathf.Lerp(p.y, hit.point.y, 1 - Mathf.Exp(-dt * 12)); mover.position = p; }
            phase = Mathf.Repeat(phase + pace * dt / stride, 1); float w = Mathf.Clamp01(pace / (speed * 0.7f));
            mixer.SetInputWeight(0, 1 - w); mixer.SetInputWeight(1, w); stand.SetTime(Mathf.Repeat(clock, idle.length)); step.SetTime(phase * walk.length);
        }
    }
}
