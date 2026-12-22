#if UNITY_EDITOR
using System.IO;
using UnityEngine;

namespace Scheherazade
{
    /// Joue une partie toute seule dans l'éditeur : marche, course, virages, entrée dans l'échoppe, conversation. Écrit Captures/essai.txt.
    public class AutoTest : MonoBehaviour
    {
        public HeroController hero; public HeroAnimator anim; public Hud hud; public Merchant merchant;
        static readonly Vector3[] Route = { new Vector3(0, 0, 12), new Vector3(0, 0, 40), new Vector3(4, 0, 50), new Vector3(10, 0, 46), new Vector3(10, 0, 8), new Vector3(0, 0, 7), new Vector3(0, 0, 21), new Vector3(-5.9f, 0, 21) };
        int step; float clock, still, slipSum, slipMax; int samples; string log = ""; bool talking;

        void Start() { Time.captureDeltaTime = 1 / 60f; Directory.CreateDirectory("Captures"); }

        void Update()
        {
            clock += Time.deltaTime;
            if (hero.Speed > 0.5f && clock > 1) { slipSum += anim.SlipCmPerSecond; samples++; slipMax = Mathf.Max(slipMax, anim.SlipCmPerSecond); }
            if (step < Route.Length)
            {
                Vector3 d = Route[step] - hero.transform.position; d.y = 0;
                if (d.magnitude < 0.5f) { log += clock.ToString("0.0") + " s : étape " + step + " atteinte\n"; Shot("etape-" + step); step++; still = 0; return; }
                float yaw = Mathf.Atan2(d.x, d.z) - hud.transformCam.eulerAngles.y * Mathf.Deg2Rad;
                hud.Auto = new Vector2(Mathf.Sin(yaw), Mathf.Cos(yaw)) * (step % 2 == 0 ? 0.55f : 1);
                still = hero.Speed < 0.2f ? still + Time.deltaTime : 0;
                if (still > 4) Finish("BLOQUÉ à " + hero.transform.position + " vers l'étape " + step);
                return;
            }
            hud.Auto = Vector2.zero; still += Time.deltaTime;
            if (still > 1 && !talking) { talking = true; hud.PressTalk(); }
            if (still > 4.5f && still - Time.deltaTime <= 4.5f) Shot("conversation");
            if (still > 5) Finish(hero.Frozen ? "OK, conversation ouverte" : "ÉCHEC, la conversation ne s'est pas ouverte");
        }

        void Shot(string name) { ScreenCapture.CaptureScreenshot("Captures/essai-" + name + ".png"); }

        void Finish(string result)
        {
            log += "Glissement moyen " + (slipSum / Mathf.Max(samples, 1)).ToString("0.00") + " cm/s, maximum " + slipMax.ToString("0.00") + " cm/s\nRésultat : " + result + "\n";
            File.WriteAllText("Captures/essai.txt", log); Debug.Log(log); Time.captureDeltaTime = 0; enabled = false;
            UnityEditor.EditorApplication.Exit(result.StartsWith("OK") ? 0 : 2);
        }
    }
}
#endif
