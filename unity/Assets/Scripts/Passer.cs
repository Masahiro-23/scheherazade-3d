using UnityEngine;
using UnityEngine.Animations;
using UnityEngine.Playables;

namespace Scheherazade
{
    /// Un passant : il suit son trajet, s'arrête un instant au bout, et attend si le héros est devant lui.
    [RequireComponent(typeof(Animator))]
    public class Passer : MonoBehaviour
    {
        public AnimationClip idle, walk;
        public Transform hero;
        public Vector3[] route = new Vector3[0];
        public float speed = 1.15f, stride = 1.35f;      // la foulée suit la distance parcourue : les pieds ne patinent pas

        PlayableGraph graph; AnimationMixerPlayable mixer; AnimationClipPlayable stand, step;
        int next = 1; float pause, pace, phase, clock;

        void OnEnable()
        {
            var animator = GetComponent<Animator>(); animator.applyRootMotion = false; animator.cullingMode = AnimatorCullingMode.CullCompletely;
            graph = PlayableGraph.Create(name); mixer = AnimationMixerPlayable.Create(graph, 2);
            stand = AnimationClipPlayable.Create(graph, idle); step = AnimationClipPlayable.Create(graph, walk);
            stand.SetSpeed(0); step.SetSpeed(0); graph.Connect(stand, 0, mixer, 0); graph.Connect(step, 0, mixer, 1);
            AnimationPlayableOutput.Create(graph, name, animator).SetSourcePlayable(mixer); mixer.SetInputWeight(0, 1); graph.Play();
            clock = Random.value * 10;
        }

        void OnDisable() { if (graph.IsValid()) graph.Destroy(); }

        void Update()
        {
            float dt = Time.deltaTime, want = 0; clock += dt;
            if (route.Length > 1)
            {
                Vector3 d = route[next] - transform.position; d.y = 0;
                if (pause > 0) pause -= dt;
                else if (d.magnitude < 0.15f) { next = (next + 1) % route.Length; pause = 1 + Random.value * 4; }
                else
                {
                    Vector3 h = hero.position - transform.position; h.y = 0;
                    bool blocked = h.magnitude < 1.1f && Vector3.Dot(h, d) > 0;
                    transform.rotation = Quaternion.RotateTowards(transform.rotation, Quaternion.LookRotation(d), 200 * dt);
                    if (!blocked) want = speed * Mathf.Clamp01(Vector3.Dot(transform.forward, d.normalized));
                }
            }
            pace = Mathf.MoveTowards(pace, want, 3 * dt); transform.position += transform.forward * (pace * dt);
            phase = Mathf.Repeat(phase + pace * dt / stride, 1); float w = Mathf.Clamp01(pace / (speed * 0.7f));
            mixer.SetInputWeight(0, 1 - w); mixer.SetInputWeight(1, w); stand.SetTime(Mathf.Repeat(clock, idle.length)); step.SetTime(phase * walk.length);
        }
    }
}
