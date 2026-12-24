using UnityEngine;

namespace Scheherazade
{
    /// Déplace le héros : joystick ou clavier, relatif à la caméra, avec une inertie de jeu.
    [RequireComponent(typeof(CharacterController))]
    public class HeroController : MonoBehaviour
    {
        public Hud hud;
        public Transform cam;
        public float acceleration = 6f, braking = 9f, turnTime = 0.13f, jumpHeight = 0.95f, gravity = 17;
        public Vector3 home = new Vector3(-0.6f, 0.05f, -5.8f); public float homeYaw;

        /// Vitesse réelle au sol : si un mur nous arrête, elle tombe à zéro et les jambes aussi.
        public float Speed { get; private set; }
        public bool Frozen;
        /// En l'air : 0 au sol, puis temps écoulé depuis l'appel.
        public float Airborne { get; private set; }

        CharacterController body;
        float wanted, heading, turnVelocity, fall, coyote, asked = 9;

        void Awake() { body = GetComponent<CharacterController>(); Physics.IgnoreLayerCollision(2, 8); heading = transform.eulerAngles.y; }

        public void Place(Vector3 position, float yaw)
        {
            body.enabled = false; transform.SetPositionAndRotation(position, Quaternion.Euler(0, yaw, 0)); body.enabled = true;
            heading = yaw; wanted = Speed = fall = turnVelocity = 0;
        }

        public void FaceTowards(Vector3 point)
        {
            Vector3 d = point - transform.position; d.y = 0;
            if (d.sqrMagnitude < 0.01f) return;
            heading = Mathf.SmoothDampAngle(heading, Mathf.Atan2(d.x, d.z) * Mathf.Rad2Deg, ref turnVelocity, 0.2f);
        }

        void Update()
        {
            float dt = Time.deltaTime;
            if (dt <= 0) return;
            Vector2 stick = Frozen || hud == null ? Vector2.zero : hud.Move;
            float push = Mathf.Clamp01(stick.magnitude), target = 0;
            if (push > 0.12f)
            {
                // Le stick à mi-course marche, poussé à fond il court.
                target = push < 0.7f ? Mathf.Lerp(0.8f, GaitSolver.WalkSpeed, (push - 0.12f) / 0.4f)
                                     : Mathf.Lerp(GaitSolver.WalkSpeed, GaitSolver.RunSpeed, (push - 0.7f) / 0.25f);
                float yaw = Mathf.Atan2(stick.x, stick.y) * Mathf.Rad2Deg + cam.eulerAngles.y;
                heading = Mathf.SmoothDampAngle(heading, yaw, ref turnVelocity, turnTime, 540);
                // On ralentit dans un demi-tour au lieu de déraper.
                target *= Mathf.Lerp(0.25f, 1, Mathf.InverseLerp(150, 50, Mathf.Abs(Mathf.DeltaAngle(heading, yaw))));
            }
            wanted = Mathf.MoveTowards(wanted, target, (target > wanted ? acceleration : braking) * dt);
            transform.rotation = Quaternion.Euler(0, heading, 0);
            // Saut : on accepte l'appui un court instant avant de toucher le sol ou après l'avoir quitté.
            coyote = body.isGrounded ? 0 : coyote + dt; asked = !Frozen && hud != null && hud.TakeJump() ? 0 : asked + dt;
            if (body.isGrounded && fall < 0) fall = -4; else fall -= gravity * dt;      // -4 : on reste collé aux marches en descendant
            if (asked < 0.14f && coyote < 0.12f) { fall = Mathf.Sqrt(2 * gravity * jumpHeight); asked = coyote = 9; Airborne = 0.001f; }
            if ((body.collisionFlags & CollisionFlags.Above) != 0 && fall > 0) fall = 0;
            Vector3 before = transform.position;
            body.Move((transform.forward * wanted + Vector3.up * fall) * dt);
            if (body.isGrounded && fall <= 0) { Airborne = 0; coyote = 0; } else if (Airborne > 0 || coyote > 0.15f) Airborne += dt;
            Vector3 moved = transform.position - before; moved.y = 0;
            float real = moved.magnitude / dt;
            wanted = Mathf.Min(wanted, real + 1.2f);
            Speed = Mathf.Min(real, GaitSolver.RunSpeed * 1.05f);
            if (transform.position.y < -5) Place(home, homeYaw);
        }
    }
}
