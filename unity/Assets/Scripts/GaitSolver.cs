using UnityEngine;

namespace Scheherazade
{
    /// Règle la marche sur la vitesse réelle : cadence, mélange repos/marche/course et phase commune.
    public class GaitSolver
    {
        public const float WalkSpeed = 1.55f, RunSpeed = 4.5f;
        public const float WalkStride = 1.42f, RunStride = 3.05f;   // mètres par cycle, mesurés sur le pied d'appui
        public const float RunOffset = 0.945f;                       // décale la course pour que les appuis tombent ensemble

        public float Phase, Idle = 1, Walk, Run;

        public void Step(float speed, float dt)
        {
            float move = Mathf.Clamp01(speed / WalkSpeed);
            float run = Mathf.Clamp01((speed - WalkSpeed) / (RunSpeed - WalkSpeed));
            Idle = 1 - move; Run = move * run; Walk = move * (1 - run);
            if (speed < 0.03f) return;
            float stride = Mathf.Lerp(WalkStride, RunStride, run);
            Phase = Mathf.Repeat(Phase + Mathf.Max(speed, WalkSpeed) / stride * dt, 1);
        }

        public float RunPhase { get { return Mathf.Repeat(Phase + RunOffset, 1); } }

        /// Le pied est-il à l'appui ? side = 0 gauche, 1 droit.
        public bool Planted(int side)
        {
            if (Idle > 0.75f) return false;
            float run = Run / Mathf.Max(Run + Walk, 1e-4f);
            float a = Mathf.Lerp(0.33f, 0.435f, run), b = Mathf.Lerp(0.71f, 0.59f, run);
            float p = Mathf.Repeat(Phase + 0.5f * side, 1);
            return p > a && p < b;
        }
    }

    /// Fixe un pied au sol tant qu'il porte le corps, puis le rend en douceur à l'animation.
    public class FootLock
    {
        public const float MaxPull = 0.28f, Release = 0.09f;
        Vector3 anchor, offset;
        public bool Locked { get; private set; }
        public float Weight { get; private set; }
        /// Où le pied va se trouver : le point fixé s'il est posé, sinon la position de l'animation.
        public Vector3 Where(Vector3 animated) { return Locked ? anchor : animated + offset; }

        /// animated = cheville voulue par l'animation (monde) ; groundY = hauteur de cheville posée au sol.
        public Vector3 Solve(Vector3 animated, bool planted, float groundY, float dt)
        {
            if (planted && !Locked && offset.magnitude < MaxPull * 0.6f)
            {
                Locked = true; anchor = animated + offset;
            }
            if (Locked)
            {
                anchor.y = Mathf.Lerp(anchor.y, groundY, 1 - Mathf.Exp(-dt / 0.03f));
                Vector3 pull = anchor - animated;
                if (!planted || new Vector2(pull.x, pull.z).magnitude > MaxPull) Locked = false;
                else offset = pull;
            }
            if (!Locked) offset *= Mathf.Exp(-dt / Release);
            Weight = Mathf.MoveTowards(Weight, Locked ? 1 : 0, dt / 0.08f);
            return animated + offset;
        }

        public void Reset() { offset = Vector3.zero; Locked = false; Weight = 0; }
    }
}
