using UnityEngine;

namespace Scheherazade
{
    /// Donne aux matières la lumière du soir : carte des lampes, couleur de la brume, point du panorama.
    [ExecuteAlways]
    public class Ambiance : MonoBehaviour
    {
        public Texture2D probes;
        public Rect area = new Rect(-24, -42, 48, 92);
        public Color haze = new Color(0.27f, 0.20f, 0.22f, 1);      // valeurs linéaires
        public Vector3 panorama = new Vector3(0, 1.2f, 3);

        void OnEnable() { Apply(); }

        public void Apply()
        {
            Shader.SetGlobalTexture("_Sondes", probes);
            Shader.SetGlobalVector("_SondesZone", new Vector4(area.x, area.y, 1 / area.width, 1 / area.height));
            Shader.SetGlobalVector("_BrumeCouleur", new Vector4(haze.r, haze.g, haze.b, 1));
            Shader.SetGlobalVector("_RefletCentre", panorama);
        }

        void OnDisable() { Shader.SetGlobalVector("_BrumeCouleur", Vector4.zero); }
    }
}
