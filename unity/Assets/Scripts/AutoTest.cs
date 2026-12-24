#if UNITY_EDITOR
using System.IO;
using UnityEngine;

namespace Scheherazade
{
    /// Joue une partie toute seule dans l'éditeur : carrefour, bar à sushis, conversation, escalier, saut sur la passerelle. Écrit Captures/essai.txt.
    public class AutoTest : MonoBehaviour
    {
        public HeroController hero; public HeroAnimator anim; public Hud hud;
        struct Stop { public Vector3 at; public string name; public bool run, talk, jump; public Stop(float x, float y, float z, string name, bool run = false, bool talk = false, bool jump = false) { at = new Vector3(x, y, z); this.name = name; this.run = run; this.talk = talk; this.jump = jump; } }
        static readonly Stop[] Route =
        {
            new Stop(-0.6f, 0, 2.5f, "carrefour"), new Stop(-5.4f, 0, 8.6f, "trottoir", true), new Stop(-5.4f, 0, 20.8f, "devant-le-bar", true), new Stop(-9.4f, 0, 20.8f, "bar", false, true),
            new Stop(-5.8f, 0, 20.8f, "sortie"), new Stop(-6.1f, 0, 21.6f, "pied-de-l-escalier"), new Stop(-6.1f, 5, 30.9f, "haut-de-l-escalier"), new Stop(0, 5, 31.1f, "passerelle", true, false, true)
        };
        int step; float clock, still, wait, slipSum, slipMax, slipStep, top, near = 99; Passer[] people; int samples; bool climbing; string log = ""; bool talked;

        void Start() { Time.captureDeltaTime = 1 / 60f; Directory.CreateDirectory("Captures"); people = FindObjectsByType<Passer>(); }

        void Update()
        {
            clock += Time.deltaTime; if (clock < 0.5f) return;
            if (hero.Speed > 0.5f && clock > 1 && hero.Airborne <= 0) { slipSum += anim.SlipCmPerSecond; samples++; slipMax = Mathf.Max(slipMax, anim.SlipCmPerSecond); slipStep = Mathf.Max(slipStep, anim.SlipCmPerSecond); }
            foreach (var p in people) { Vector3 g = p.mover.position - hero.transform.position; if (Mathf.Abs(g.y) < 1 && p.GetComponentInParent<Merchant>() == null) near = Mathf.Min(near, new Vector2(g.x, g.z).magnitude); }
            if (step >= Route.Length) { Finish("OK, tout le parcours est fait"); return; }
            Stop s = Route[step]; Vector3 d = s.at - hero.transform.position; float up = Mathf.Abs(d.y); d.y = 0;
            if (d.magnitude < 0.45f || wait > 0)
            {
                if (wait == 0) { if (up > 1.2f) { Finish("ÉCHEC, mauvaise hauteur à l'étape " + s.name + " : " + hero.transform.position); return; } log += clock.ToString("0.0") + " s : " + s.name + ", glissement max " + slipStep.ToString("0.0") + " cm/s, passant le plus proche " + near.ToString("0.00") + " m\n"; slipStep = 0; near = 99; top = hero.transform.position.y; }
                hud.Auto = Vector2.zero; float before = wait; wait += Time.deltaTime;
                if (s.jump && before == 0) hud.PressJump();
                if (s.jump) top = Mathf.Max(top, hero.transform.position.y);
                if (Passed(before, s.jump ? 0.33f : 0.25f)) hud.Photo(Camera.main, "Captures/essai-" + step + "-" + s.name + ".png");
                if (s.talk && Passed(before, 0.9f)) hud.PressTalk();
                if (s.talk && Passed(before, 2.8f)) { talked = hero.Frozen; hud.Photo(Camera.main, "Captures/essai-conversation.png"); }
                if (s.talk && Passed(before, 3.4f)) hud.PressLeave();
                if (wait < (s.talk ? 4.6f : 0.95f)) return;
                if (s.talk && !talked) { Finish("ÉCHEC, la conversation ne s'est pas ouverte"); return; }
                if (s.jump) { log += "saut : " + (top - hero.transform.position.y).ToString("0.00") + " m\n"; if (top - hero.transform.position.y < 0.5f) { Finish("ÉCHEC, le saut ne monte pas"); return; } }
                step++; still = wait = 0; return;
            }
            if (!climbing && s.name == "haut-de-l-escalier" && hero.transform.position.y > 2.4f) { climbing = true; Profile(); }
            float yaw = Mathf.Atan2(d.x, d.z) - Camera.main.transform.eulerAngles.y * Mathf.Deg2Rad; hud.Auto = new Vector2(Mathf.Sin(yaw), Mathf.Cos(yaw)) * (s.run && d.magnitude > 2 ? 1 : 0.55f);
            still = hero.Speed < 0.2f ? still + Time.deltaTime : 0; if (still > 5) { hud.Photo(Camera.main, "Captures/essai-bloque.png"); Finish("BLOQUÉ à " + hero.transform.position + " vers " + s.name); }
        }

        /// Le héros vu de côté au milieu de l'escalier : on y contrôle les bottes sur les marches.
        void Profile()
        {
            var side = new GameObject("Profil").AddComponent<Camera>(); side.CopyFrom(Camera.main); side.fieldOfView = 36;
            Vector3 p = hero.transform.position; side.transform.position = p + new Vector3(3.2f, 0.9f, 0.3f); side.nearClipPlane = 2.55f; side.transform.LookAt(p + Vector3.up * 0.75f);
            hud.Photo(side, "Captures/essai-profil-escalier.png"); Destroy(side.gameObject);
        }

        bool Passed(float before, float time) { return before < time && wait >= time; }

        void Finish(string result)
        {
            log += "Glissement moyen " + (slipSum / Mathf.Max(samples, 1)).ToString("0.00") + " cm/s, maximum " + slipMax.ToString("0.00") + " cm/s\nRésultat : " + result + "\n";
            File.WriteAllText("Captures/essai.txt", log); Debug.Log("TOKYO: " + log); Time.captureDeltaTime = 0; enabled = false;
            UnityEditor.EditorApplication.Exit(result.StartsWith("OK") ? 0 : 2);
        }
    }
}
#endif
