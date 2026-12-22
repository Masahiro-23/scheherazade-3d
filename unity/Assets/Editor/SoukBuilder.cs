using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace Scheherazade.EditorTools
{
    /// Réglages d'import : un FBX remplacé par un autre garde les mêmes réglages.
    class ArtImport : AssetPostprocessor
    {
        void OnPreprocessModel()
        {
            if (!assetPath.StartsWith("Assets/Art/")) return;
            var m = (ModelImporter)assetImporter; bool hero = assetPath.EndsWith("Voyageur.fbx");
            m.importCameras = m.importLights = false; m.isReadable = false; m.importBlendShapes = false;
            m.importNormals = ModelImporterNormals.Import; m.importTangents = ModelImporterTangents.None;
            m.animationType = hero ? ModelImporterAnimationType.Generic : ModelImporterAnimationType.None;
            m.importAnimation = hero; m.animationCompression = ModelImporterAnimationCompression.Off;
        }
        void OnPreprocessAnimation()
        {
            var m = (ModelImporter)assetImporter; var clips = m.defaultClipAnimations;
            foreach (var c in clips) { c.loopTime = true; c.name = c.name.Split('|').Last(); }
            m.clipAnimations = clips;
        }
        void OnPreprocessTexture()
        {
            if (!assetPath.EndsWith("Voyageur.png")) return;
            var t = (TextureImporter)assetImporter; t.maxTextureSize = 2048; t.anisoLevel = 4; t.textureCompression = TextureImporterCompression.CompressedHQ;
        }
    }

    public static class SoukBuilder
    {
        const string ScenePath = "Assets/Souk.unity";
        [Serializable] class Palette { public Tint[] couleurs; }
        [Serializable] class Tint { public string nom, hex; }

        [MenuItem("Scheherazade/1. Préparer le projet et la scène")]
        public static void Preparer()
        {
            Settings(); Pipeline(); Scene(); AssetDatabase.SaveAssets(); Debug.Log("SOUK: scène prête");
        }

        static void Settings()
        {
            PlayerSettings.companyName = "Scheherazade"; PlayerSettings.productName = "Scheherazade Souk"; PlayerSettings.bundleVersion = "0.1";
            PlayerSettings.colorSpace = ColorSpace.Linear;
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.AutoRotation;
            PlayerSettings.allowedAutorotateToPortrait = PlayerSettings.allowedAutorotateToPortraitUpsideDown = false;
            PlayerSettings.allowedAutorotateToLandscapeLeft = PlayerSettings.allowedAutorotateToLandscapeRight = true;
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android, "com.scheherazade.souk");
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
            var asset = new SerializedObject(AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/ProjectSettings.asset")[0]);
            var input = asset.FindProperty("activeInputHandler"); if (input != null) { input.intValue = 0; asset.ApplyModifiedPropertiesWithoutUndo(); }
        }

        static void Pipeline()
        {
            Directory.CreateDirectory("Assets/Settings");
            var data = AssetDatabase.LoadAssetAtPath<UniversalRendererData>("Assets/Settings/Rendu.asset");
            var urp = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>("Assets/Settings/URP.asset");
            if (data == null) { data = ScriptableObject.CreateInstance<UniversalRendererData>(); AssetDatabase.CreateAsset(data, "Assets/Settings/Rendu.asset"); }
            if (urp == null) { urp = UniversalRenderPipelineAsset.Create(data); AssetDatabase.CreateAsset(urp, "Assets/Settings/URP.asset"); }
            urp.shadowDistance = 45; urp.shadowCascadeCount = 2; urp.msaaSampleCount = 4; urp.supportsHDR = false; urp.renderScale = 1;
            urp.mainLightShadowmapResolution = 2048; EditorUtility.SetDirty(urp);
            GraphicsSettings.defaultRenderPipeline = urp;
            int level = QualitySettings.GetQualityLevel();
            for (int q = 0; q < QualitySettings.names.Length; q++) { QualitySettings.SetQualityLevel(q, false); QualitySettings.renderPipeline = urp; QualitySettings.vSyncCount = 0; }
            QualitySettings.SetQualityLevel(level, false);
        }

        static Material Paint(string name, Color color, float glow = 0, float ink = 0, Texture map = null)
        {
            Directory.CreateDirectory("Assets/Materials"); string path = "Assets/Materials/" + name + ".mat";
            var m = AssetDatabase.LoadAssetAtPath<Material>(path); var shader = Shader.Find("Scheherazade/Dessin");
            if (m == null) { m = new Material(shader); AssetDatabase.CreateAsset(m, path); }
            m.shader = shader; m.SetColor("_BaseColor", color); m.SetFloat("_Glow", glow); m.SetFloat("_InkWidth", ink); if (map != null) m.SetTexture("_BaseMap", map);
            EditorUtility.SetDirty(m); return m;
        }

        static GameObject Model(string name)
        {
            var asset = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Art/" + name + ".fbx");
            if (asset == null) throw new Exception("SOUK: modèle absent : " + name);
            var go = UnityEngine.Object.Instantiate(asset); go.name = name; return go;
        }

        static void Scene()
        {
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            var paints = new Dictionary<string, Material>();
            foreach (var t in JsonUtility.FromJson<Palette>(File.ReadAllText("Assets/Art/palette.json")).couleurs)
            {
                ColorUtility.TryParseHtmlString(t.hex, out Color c); paints[t.nom] = Paint(t.nom, c, t.nom == "lampe" ? 0.9f : 0);
            }
            // Soleil de fin d'après-midi, ciel et brume de la même famille que l'image de référence.
            var sun = new GameObject("Soleil").AddComponent<Light>(); sun.type = LightType.Directional; sun.color = new Color(1, 0.93f, 0.80f); sun.intensity = 1.15f;
            sun.shadows = LightShadows.Soft; sun.transform.rotation = Quaternion.Euler(52, -38, 0);
            RenderSettings.ambientMode = AmbientMode.Flat; RenderSettings.ambientLight = new Color(0.6f, 0.55f, 0.6f);
            RenderSettings.fog = true; RenderSettings.fogMode = FogMode.Linear; RenderSettings.fogStartDistance = 35; RenderSettings.fogEndDistance = 170; RenderSettings.fogColor = new Color(0.80f, 0.86f, 0.88f);

            // Le FBX place l'avant de Blender vers -Z : un demi-tour donne (x, y, z) Blender = (x, z, y) Unity.
            var souk = Model("Souk"); souk.transform.rotation = Quaternion.Euler(0, 180, 0);
            Transform seller = null;
            foreach (var r in souk.GetComponentsInChildren<MeshRenderer>())
            {
                if (r.name == "Collision")
                {
                    r.gameObject.AddComponent<MeshCollider>().sharedMesh = r.GetComponent<MeshFilter>().sharedMesh;
                    UnityEngine.Object.DestroyImmediate(r.GetComponent<MeshFilter>()); UnityEngine.Object.DestroyImmediate(r); continue;
                }
                r.sharedMaterials = r.sharedMaterials.Select(m => paints.TryGetValue(m.name, out Material p) ? p : throw new Exception("SOUK: couleur inconnue " + m.name)).ToArray();
                if (r.name == "Marchand") seller = r.transform; else r.gameObject.isStatic = true;
            }

            var hero = new GameObject("Héros"); hero.transform.position = new Vector3(0, 0.05f, 3);
            var body = hero.AddComponent<CharacterController>(); body.height = 1.68f; body.radius = 0.24f; body.center = new Vector3(0, 0.86f, 0); body.stepOffset = 0.3f; body.skinWidth = 0.02f;
            hero.layer = 2;                                           // Ignore Raycast : ni la caméra ni les pieds ne touchent le héros
            var control = hero.AddComponent<HeroController>();
            var model = Model("Voyageur"); model.transform.SetParent(hero.transform, false); model.transform.localPosition = new Vector3(0, -0.02f, 0);
            var skin = model.GetComponentInChildren<SkinnedMeshRenderer>(); skin.updateWhenOffscreen = true;
            skin.sharedMaterials = Enumerable.Repeat(Paint("Voyageur", Color.white, 0, 0.0035f, AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/Art/Voyageur.png")), skin.sharedMaterials.Length).ToArray();
            if (model.GetComponent<Animator>() == null) model.AddComponent<Animator>();
            var clips = AssetDatabase.LoadAllAssetsAtPath("Assets/Art/Voyageur.fbx").OfType<AnimationClip>().ToArray();
            AnimationClip Clip(string n) { return clips.FirstOrDefault(c => c.name == n) ?? throw new Exception("SOUK: animation absente " + n + " parmi " + string.Join(", ", clips.Select(c => c.name))); }
            var anim = model.AddComponent<HeroAnimator>(); anim.idle = Clip("Repos"); anim.walk = Clip("Marche"); anim.run = Clip("Course"); anim.hero = control;

            var camera = new GameObject("Caméra") { tag = "MainCamera" }.AddComponent<Camera>(); camera.gameObject.AddComponent<AudioListener>();
            camera.fieldOfView = 58; camera.nearClipPlane = 0.08f; camera.farClipPlane = 180; camera.clearFlags = CameraClearFlags.SolidColor; camera.backgroundColor = new Color(0.53f, 0.76f, 0.88f);
            var hud = new GameObject("Interface").AddComponent<Hud>(); hud.hero = anim; hud.transformCam = camera.transform;
            var view = camera.gameObject.AddComponent<FollowCamera>(); view.hud = hud; view.hero = control;
            control.hud = hud; control.cam = camera.transform;

            // Karim, derrière son comptoir, regarde vers la porte (+X).
            var karim = new GameObject("Karim"); karim.transform.SetPositionAndRotation(new Vector3(-8.35f, 0, 20.7f), Quaternion.Euler(0, 90, 0));
            seller.SetParent(karim.transform, true); seller.position = karim.transform.position; seller.rotation = karim.transform.rotation;
            seller.GetComponent<MeshRenderer>().sharedMaterials = seller.GetComponent<MeshRenderer>().sharedMaterials.Select(m => { var k = Paint(m.name + "-perso", m.GetColor("_BaseColor"), 0, 0.004f); return k; }).ToArray();
            var face = new GameObject("Visage").transform; face.SetParent(karim.transform, false); face.localPosition = new Vector3(0, 1.62f, 0);
            var merchant = karim.AddComponent<Merchant>(); merchant.hero = control; merchant.view = view; merchant.hud = hud; merchant.face = face;

            EditorSceneManager.SaveScene(scene, ScenePath); EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
        }

        /// Quelques vues fixes, pour juger le décor sans lancer le jeu.
        [MenuItem("Scheherazade/2. Captures")]
        public static void Captures()
        {
            EditorSceneManager.OpenScene(ScenePath); Directory.CreateDirectory("Captures");
            var cam = Camera.main; var hero = GameObject.Find("Héros").transform; var anim = hero.GetComponentInChildren<HeroAnimator>();
            void View(string name, Vector3 at, float yaw, AnimationClip clip, float phase, Vector3 eye, Vector3 target)
            {
                hero.SetPositionAndRotation(at, Quaternion.Euler(0, yaw, 0)); clip.SampleAnimation(anim.gameObject, phase * clip.length);
                cam.transform.position = eye; cam.transform.LookAt(target);
                var rt = new RenderTexture(1920, 1080, 24, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB) { antiAliasing = 4 }; cam.targetTexture = rt; cam.Render(); cam.Render();
                RenderTexture.active = rt; var t = new Texture2D(1920, 1080, TextureFormat.RGB24, false); t.ReadPixels(new Rect(0, 0, 1920, 1080), 0, 0); t.Apply();
                File.WriteAllBytes("Captures/" + name + ".png", t.EncodeToPNG()); cam.targetTexture = null; RenderTexture.active = null;
            }
            View("1-ruelle", new Vector3(0, 0, 6), 0, anim.walk, 0.55f, new Vector3(0.4f, 2.1f, 2.4f), new Vector3(0, 1.5f, 12));
            View("2-porte", new Vector3(-1, 0, 21), -90, anim.walk, 0.3f, new Vector3(2.1f, 1.9f, 19.4f), new Vector3(-6, 1.3f, 21));
            View("3-echoppe", new Vector3(-5.6f, 0, 21), -90, anim.idle, 0, new Vector3(-3.4f, 1.8f, 20.1f), new Vector3(-8.4f, 1.3f, 21));
            View("4-place", new Vector3(0, 0, 46), 0, anim.run, 0.4f, new Vector3(0.8f, 2.3f, 42), new Vector3(0, 2.6f, 58));
            View("5-face", new Vector3(0, 0, 30), 180, anim.idle, 0, new Vector3(0.6f, 1.5f, 27.6f), new Vector3(0, 1.1f, 30));
            Debug.Log("SOUK: captures faites");
        }

        /// Lancer sans -quit : le jeu se joue seul puis ferme Unity (code 0 si tout va bien).
        public static void Essai()
        {
            EditorSceneManager.OpenScene(ScenePath);
            var hud = UnityEngine.Object.FindAnyObjectByType<Hud>(); var test = new GameObject("Essai").AddComponent<AutoTest>();
            test.hud = hud; test.anim = hud.hero; test.hero = hud.hero.hero; test.merchant = UnityEngine.Object.FindAnyObjectByType<Merchant>();
            EditorSettings.enterPlayModeOptionsEnabled = true; EditorSettings.enterPlayModeOptions = EnterPlayModeOptions.DisableDomainReload;
            EditorApplication.EnterPlaymode();
        }

        [MenuItem("Scheherazade/3. Fabriquer l'appli Android")]
        public static void Apk()
        {
            Directory.CreateDirectory("Build");
            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions { scenes = new[] { ScenePath }, target = BuildTarget.Android, locationPathName = "Build/Scheherazade-Souk.apk", options = BuildOptions.None });
            Debug.Log("SOUK: appli " + report.summary.result + " " + report.summary.totalSize / 1048576 + " Mo");
            if (Application.isBatchMode) EditorApplication.Exit(report.summary.result == BuildResult.Succeeded ? 0 : 1);
        }
    }
}
