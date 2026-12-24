using UnityEngine;

namespace Scheherazade
{
    /// Caméra à l'épaule : le doigt droit la tourne, elle revient derrière le héros et ne traverse pas les murs.
    public class FollowCamera : MonoBehaviour
    {
        public Hud hud;
        public HeroController hero;
        public LayerMask walls = 1;
        public float distance = 3.3f, height = 1.52f, side = 0.0f, fov = 45, closeFov = 30;
        /// Quand on parle : gros plan sur ce visage.
        public Transform focus;

        Camera view; float close; float yaw, pitch = 5.5f, dist, idleLook; Transform last;
        Vector3 pivot, pivotVelocity;

        void Start() { view = GetComponent<Camera>(); Snap(); }

        public void Snap()
        {
            yaw = hero.transform.eulerAngles.y; dist = distance; pivot = hero.transform.position + Vector3.up * height; pivotVelocity = Vector3.zero;
        }

        void LateUpdate()
        {
            float dt = Time.deltaTime;
            if (dt <= 0) return;
            Vector2 look = hud.TakeLook();
            close = Mathf.MoveTowards(close, focus != null ? 1 : 0, dt / 0.7f);
            if (focus != null) last = focus;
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
            pivot = Vector3.SmoothDamp(pivot, hero.transform.position + Vector3.up * height, ref pivotVelocity, 0.06f);
            Quaternion rotation = Quaternion.Euler(pitch, yaw, 0);
            Vector3 shoulder = pivot + rotation * Vector3.right * side, back = rotation * Vector3.back;
            float free = distance;
            if (Physics.SphereCast(pivot, 0.2f, (shoulder + back * distance - pivot).normalized, out RaycastHit hit, distance, walls, QueryTriggerInteraction.Ignore)) free = Mathf.Max(hit.distance, 0.6f);
            dist = free < dist ? free : Mathf.Lerp(dist, free, 1 - Mathf.Exp(-dt * 3.5f));
            Vector3 at = Vector3.Lerp(pivot, shoulder, dist / distance) + back * dist;
            if (close > 0 && last != null)
            {
                // Gros plan : on se place entre les deux, un peu de côté, le visage au tiers de l'image.
                Vector3 to = hero.transform.position + Vector3.up * height - last.position; to.y = 0; to.Normalize();
                Vector3 eye = last.position + Quaternion.Euler(0, 16, 0) * to * 1.15f + Vector3.up * 0.03f; float k = close * close * (3 - 2 * close);
                Quaternion face = Quaternion.LookRotation(last.position + Vector3.down * 0.05f + Vector3.Cross(Vector3.up, to) * 0.1f - eye);
                at = Vector3.Lerp(at, eye, k); rotation = Quaternion.Slerp(rotation, face, k); view.fieldOfView = Mathf.Lerp(fov, closeFov, k);
            }
            else view.fieldOfView = fov;
            transform.SetPositionAndRotation(at, rotation);
        }
    }
}
