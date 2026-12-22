using UnityEngine;

namespace Scheherazade
{
    /// Caméra à l'épaule : le doigt droit la tourne, elle revient derrière le héros et ne traverse pas les murs.
    public class FollowCamera : MonoBehaviour
    {
        public Hud hud;
        public HeroController hero;
        public LayerMask walls = 1;
        public float distance = 3.6f, height = 1.45f;
        /// Quand on parle : la caméra cadre ce point.
        public Transform focus;

        float yaw, pitch = 10, dist, idleLook, yawVelocity;
        Vector3 pivot, pivotVelocity;

        void Start() { Snap(); }

        public void Snap()
        {
            yaw = hero.transform.eulerAngles.y; dist = distance; pivot = hero.transform.position + Vector3.up * height; pivotVelocity = Vector3.zero;
        }

        void LateUpdate()
        {
            float dt = Time.deltaTime;
            if (dt <= 0) return;
            Vector2 look = hud.TakeLook();
            float wantDistance = distance, wantHeight = height;
            if (focus != null)
            {
                Vector3 d = focus.position - hero.transform.position;
                yaw = Mathf.SmoothDampAngle(yaw, Mathf.Atan2(d.x, d.z) * Mathf.Rad2Deg - 24, ref yawVelocity, 0.35f);
                pitch = Mathf.Lerp(pitch, 6, 1 - Mathf.Exp(-dt * 4)); wantDistance = 1.9f; wantHeight = 1.5f;
            }
            else
            {
                yaw += look.x; pitch = Mathf.Clamp(pitch - look.y, -18, 48);
                idleLook = look.sqrMagnitude > 0 ? 0 : idleLook + dt;
                if (idleLook > 1.2f && hero.Speed > 0.5f)
                {
                    float off = Mathf.DeltaAngle(yaw, hero.transform.eulerAngles.y);
                    // Pas de retour automatique quand le héros marche vers la caméra.
                    if (Mathf.Abs(off) < 130) yaw += off * (1 - Mathf.Exp(-dt * 0.9f));
                }
            }
            pivot = Vector3.SmoothDamp(pivot, hero.transform.position + Vector3.up * wantHeight, ref pivotVelocity, 0.06f);
            Quaternion rotation = Quaternion.Euler(pitch, yaw, 0);
            Vector3 shoulder = pivot + rotation * Vector3.right * 0.28f, back = rotation * Vector3.back;
            float free = wantDistance;
            if (Physics.SphereCast(pivot, 0.2f, (shoulder + back * wantDistance - pivot).normalized, out RaycastHit hit, wantDistance, walls, QueryTriggerInteraction.Ignore)) free = Mathf.Max(hit.distance, 0.6f);
            dist = free < dist ? free : Mathf.Lerp(dist, free, 1 - Mathf.Exp(-dt * 3.5f));
            transform.SetPositionAndRotation(Vector3.Lerp(pivot, shoulder, dist / wantDistance) + back * dist, rotation);
        }
    }
}
