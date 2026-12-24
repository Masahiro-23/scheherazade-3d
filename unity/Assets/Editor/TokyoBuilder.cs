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
    /// Réglages d'import : un fichier remplacé par un autre garde les mêmes réglages.
    class ArtImport : AssetPostprocessor
    {
        bool Ours { get { return assetPath.StartsWith("Assets/Art/"); } }

        void OnPreprocessModel()
        {
            if (!Ours) return;
            var m = (ModelImporter)assetImporter; bool people = !assetPath.EndsWith("Tokyo.fbx");
            m.importCameras = m.importLights = m.importBlendShapes = false; m.isReadable = false;
            m.importNormals = ModelImporterNormals.Import; m.importTangents = ModelImporterTangents.None;
            m.animationType = people ? ModelImporterAnimationType.Generic : ModelImporterAnimationType.None;
            m.importAnimation = people; m.animationCompression = ModelImporterAnimationCompression.Off;
        }

        void OnPreprocessAnimation()
        {
            if (!Ours) return;
            var m = (ModelImporter)assetImporter; var clips = m.defaultClipAnimations;
            foreach (var c in clips) { c.name = c.name.Split('|').Last(); c.loopTime = c.name != "Saut"; }
            m.clipAnimations = clips;
        }

        void OnPreprocessTexture()
        {
            if (!Ours) return;
            var t = (TextureImporter)assetImporter; string n = Path.GetFileNameWithoutExtension(assetPath);
            t.textureType = TextureImporterType.Default; t.alphaIsTransparency = false; t.anisoLevel = 4; t.maxTextureSize = 2048; t.textureCompression = TextureImporterCompression.CompressedHQ;
            if (n == "Tokyo-facades" || n == "Tokyo-atlas" || n == "Heros") { t.maxTextureSize = 4096; t.anisoLevel = 8; }
            if (n == "Tokyo-asphalte" || n == "Tokyo-paves") t.anisoLevel = 8;
            // Navigateur : ASTC, lu par le S24 et le Mac M1, plus léger à télécharger.
            bool raw = n == "Tokyo-sondes" || n == "Tokyo-ciel" || n == "Tokyo-carte" || n.StartsWith("icone-");
            if (!raw) t.SetPlatformTextureSettings(new TextureImporterPlatformSettings { name = "WebGL", overridden = true, maxTextureSize = t.maxTextureSize, format = TextureImporterFormat.ASTC_6x6, compressionQuality = 50 });
            if (n == "Tokyo-sondes") { t.sRGBTexture = false; t.mipmapEnabled = false; t.npotScale = TextureImporterNPOTScale.None; t.wrapMode = TextureWrapMode.Clamp; t.textureCompression = TextureImporterCompression.Uncompressed; }
            if (n == "Tokyo-ciel") { t.mipmapEnabled = false; t.wrapMode = TextureWrapMode.Clamp; t.textureCompression = TextureImporterCompression.Uncompressed; }
            if (n == "Tokyo-reflet") { t.wrapModeV = TextureWrapMode.Clamp; t.filterMode = FilterMode.Trilinear; t.anisoLevel = 1; }
            if (n == "Tokyo-carte" || n.StartsWith("icone-")) { t.alphaIsTransparency = n != "Tokyo-carte"; t.wrapMode = TextureWrapMode.Clamp; t.textureCompression = TextureImporterCompression.Uncompressed; }
        }
    }

    public static class TokyoBuilder
    {
        const string ScenePath = "Assets/Tokyo.unity", Art = "Assets/Art/";
        [Serializable] class Cast { public Person[] liste; }
        [Serializable] class Person { public string nom; public float taille, foulee, yeux; }

        [MenuItem("Scheherazade/1. Préparer le projet et la scène")]
        public static void Preparer()
        {
            Settings(); Pipeline(); Scene(); AssetDatabase.SaveAssets(); Debug.Log("TOKYO: scène prête");
        }

        static void Settings()
        {
            PlayerSettings.companyName = "Scheherazade"; PlayerSettings.productName = "Scheherazade Tokyo"; PlayerSettings.bundleVersion = "0.2";
            PlayerSettings.colorSpace = ColorSpace.Linear;
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.AutoRotation;
            PlayerSettings.allowedAutorotateToPortrait = PlayerSettings.allowedAutorotateToPortraitUpsideDown = false;
            PlayerSettings.allowedAutorotateToLandscapeLeft = PlayerSettings.allowedAutorotateToLandscapeRight = true;
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android, "com.scheherazade.tokyo");
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
            var asset = new SerializedObject(AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/ProjectSettings.asset")[0]);
            var input = asset.FindProperty("activeInputHandler"); if (input != null) { input.intValue = 0; asset.ApplyModifiedPropertiesWithoutUndo(); }
        }

        static T Load<T>(string path) where T : UnityEngine.Object
        {
            return AssetDatabase.LoadAssetAtPath<T>(path) ?? throw new Exception("TOKYO: fichier absent " + path);
        }

        static void Pipeline()
        {
            Directory.CreateDirectory("Assets/Settings");
            var data = AssetDatabase.LoadAssetAtPath<UniversalRendererData>("Assets/Settings/Rendu.asset");
            var urp = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>("Assets/Settings/URP.asset");
            if (data == null) { data = ScriptableObject.CreateInstance<UniversalRendererData>(); AssetDatabase.CreateAsset(data, "Assets/Settings/Rendu.asset"); }
            data.postProcessData = Load<PostProcessData>("Packages/com.unity.render-pipelines.universal/Runtime/Data/PostProcessData.asset");
            if (!data.rendererFeatures.OfType<FullScreenPassRendererFeature>().Any())
            {
                // Trait à l'encre sur les arêtes du décor.
                var ink = AssetDatabase.LoadAssetAtPath<Material>("Assets/Settings/Trait.mat");
                if (ink == null) { ink = new Material(Shader.Find("Hidden/Scheherazade/Trait")); AssetDatabase.CreateAsset(ink, "Assets/Settings/Trait.mat"); }
                var pass = ScriptableObject.CreateInstance<FullScreenPassRendererFeature>(); pass.name = "Trait"; pass.passMaterial = ink; pass.fetchColorBuffer = true;
                pass.injectionPoint = FullScreenPassRendererFeature.InjectionPoint.BeforeRenderingPostProcessing; pass.requirements = ScriptableRenderPassInput.Depth;
                AssetDatabase.AddObjectToAsset(pass, data); AssetDatabase.TryGetGUIDAndLocalFileIdentifier(pass, out string _, out long id);
                var so = new SerializedObject(data); var list = so.FindProperty("m_RendererFeatures"); var ids = so.FindProperty("m_RendererFeatureMap");
                list.arraySize = ids.arraySize = 1; list.GetArrayElementAtIndex(0).objectReferenceValue = pass; ids.GetArrayElementAtIndex(0).longValue = id; so.ApplyModifiedPropertiesWithoutUndo();
            }
            EditorUtility.SetDirty(data);
            if (urp == null) { urp = UniversalRenderPipelineAsset.Create(data); AssetDatabase.CreateAsset(urp, "Assets/Settings/URP.asset"); }
            urp.shadowDistance = 30; urp.shadowCascadeCount = 1; urp.msaaSampleCount = 4; urp.supportsHDR = true; urp.renderScale = 1; urp.supportsCameraDepthTexture = true;
            urp.mainLightShadowmapResolution = 2048; EditorUtility.SetDirty(urp);
            GraphicsSettings.defaultRenderPipeline = urp;
            int level = QualitySettings.GetQualityLevel();
            for (int q = 0; q < QualitySettings.names.Length; q++) { QualitySettings.SetQualityLevel(q, false); QualitySettings.renderPipeline = urp; QualitySettings.vSyncCount = 0; }
            QualitySettings.SetQualityLevel(level, false); AssetDatabase.SaveAssets();
        }

        static Material Paint(string name, string shader, Texture map)
        {
            Directory.CreateDirectory("Assets/Materials"); string path = "Assets/Materials/" + name + ".mat";
            var m = AssetDatabase.LoadAssetAtPath<Material>(path); var s = Shader.Find(shader) ?? throw new Exception("TOKYO: shader absent " + shader);
            if (m == null) { m = new Material(s); AssetDatabase.CreateAsset(m, path); }
            m.shader = s; if (map != null) m.SetTexture("_BaseMap", map); EditorUtility.SetDirty(m); return m;
        }

        /// Matières du décor. Celles des voitures et du train lisent la lumière là où ils passent.
        static Material City(string name, bool moving)
        {
            bool puddle = name == "flaque"; var m = Paint(name + (moving ? "-mobile" : ""), "Scheherazade/Ville", puddle ? null : Load<Texture2D>(Art + "Tokyo-" + name + ".png"));
            m.SetFloat("_Mobile", moving ? 1 : 0); m.SetFloat("_EmitGain", name == "atlas" ? 0.7f : name == "facades" ? 0.8f : 0);
            m.SetColor("_Ambient", name == "facades" ? Linear(0.66f, 0.66f, 0.66f) : Linear(0.2f, 0.21f, 0.25f)); m.SetColor("_BaseColor", puddle ? Linear(0.05f, 0.055f, 0.08f) : Color.white);
            if (puddle || name == "asphalte")
            {
                if (puddle) { m.SetFloat("_Fondu", 1); m.SetFloat("_Source", (float)BlendMode.SrcAlpha); m.SetFloat("_Dest", (float)BlendMode.OneMinusSrcAlpha); m.SetFloat("_Profondeur", 0); m.renderQueue = 3000; }
                m.EnableKeyword("_REFLET"); m.SetTexture("_Reflet", Load<Texture2D>(Art + "Tokyo-reflet.png")); m.SetFloat("_Wet", puddle ? 1 : 0.35f); m.SetFloat("_Blur", puddle ? 0 : 3.5f);
            }
            return m;
        }

        /// Les couleurs de matière sont saisies en sRGB par Unity : on part de valeurs linéaires.
        static Color Linear(float r, float g, float b) { return new Color(r, g, b, 1).gamma; }

        static AnimationClip Clip(string model, string name)
        {
            var clips = AssetDatabase.LoadAllAssetsAtPath(Art + model + ".fbx").OfType<AnimationClip>().ToArray();
            return clips.FirstOrDefault(c => c.name == name) ?? throw new Exception("TOKYO: animation absente " + model + "/" + name + " parmi " + string.Join(", ", clips.Select(c => c.name)));
        }

        static GameObject Body(string name, Transform parent, float ink)
        {
            var go = UnityEngine.Object.Instantiate(Load<GameObject>(Art + name + ".fbx")); go.name = "Corps"; go.transform.SetParent(parent, false);
            var skin = go.GetComponentInChildren<SkinnedMeshRenderer>(); bool hero = name == "Heros"; skin.updateWhenOffscreen = hero;
            var m = Paint(name, "Scheherazade/Dessin", Load<Texture2D>(Art + name + (hero ? ".jpg" : ".png"))); m.SetFloat("_InkWidth", ink); m.SetColor("_Shade", new Color(0.62f, 0.58f, 0.72f));
            m.SetFloat("_Portees", hero ? 0.6f : 0);       // les ombres dures sur un visage de dessin animé font sale
            m.SetFloat("_Decoupe", hero ? 0 : 1); if (hero) m.DisableKeyword("_ALPHATEST_ON"); else m.EnableKeyword("_ALPHATEST_ON");
            skin.sharedMaterials = Enumerable.Repeat(m, skin.sharedMaterials.Length).ToArray(); if (go.GetComponent<Animator>() == null) go.AddComponent<Animator>(); return go;
        }

        static void Scene()
        {
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            // La lumière du décor est peinte à l'avance ; cette lampe ne sert qu'à modeler les personnages et à poser leur ombre.
            var sun = new GameObject("Lampe des ombres").AddComponent<Light>(); sun.type = LightType.Directional; sun.color = Color.white; sun.intensity = 1; sun.shadows = LightShadows.Soft; sun.shadowStrength = 0.8f; sun.transform.rotation = Quaternion.Euler(62, -24, 0);
            var sky = AssetDatabase.LoadAssetAtPath<Material>("Assets/Settings/Ciel.mat"); if (sky == null) { sky = new Material(Shader.Find("Skybox/Panoramic")); AssetDatabase.CreateAsset(sky, "Assets/Settings/Ciel.mat"); }
            sky.SetTexture("_MainTex", Load<Texture2D>(Art + "Tokyo-ciel.png")); sky.SetFloat("_Exposure", 1); sky.SetColor("_Tint", new Color(0.5f, 0.5f, 0.5f, 0.5f)); EditorUtility.SetDirty(sky);
            RenderSettings.skybox = sky; RenderSettings.ambientMode = AmbientMode.Flat; RenderSettings.ambientLight = Color.gray; RenderSettings.fog = false; RenderSettings.defaultReflectionMode = DefaultReflectionMode.Custom;
            var mood = new GameObject("Ambiance").AddComponent<Ambiance>(); mood.probes = Load<Texture2D>(Art + "Tokyo-sondes.png"); mood.Apply();

            // Le FBX place l'avant de Blender vers -Z : un demi-tour donne (x, y, z) Blender = (x, z, y) Unity.
            var town = UnityEngine.Object.Instantiate(Load<GameObject>(Art + "Tokyo.fbx")); town.name = "Tokyo"; town.transform.rotation = Quaternion.Euler(0, 180, 0);
            var models = new Dictionary<string, Transform>();
            foreach (var r in town.GetComponentsInChildren<MeshRenderer>())
            {
                if (r.name == "Collision")
                {
                    r.gameObject.AddComponent<MeshCollider>().sharedMesh = r.GetComponent<MeshFilter>().sharedMesh;
                    UnityEngine.Object.DestroyImmediate(r.GetComponent<MeshFilter>()); UnityEngine.Object.DestroyImmediate(r); continue;
                }
                bool moving = r.name.StartsWith("Tokyo_Voiture") || r.name == "Tokyo_Train";
                r.sharedMaterials = r.sharedMaterials.Select(m => City(m.name.Split(' ')[0], moving)).ToArray(); r.lightProbeUsage = LightProbeUsage.Off; r.reflectionProbeUsage = ReflectionProbeUsage.Off;
                r.shadowCastingMode = moving && r.name != "Tokyo_Train" ? ShadowCastingMode.On : ShadowCastingMode.Off;
                if (moving) models[r.name] = r.transform; else r.gameObject.isStatic = true;
            }

            // Les marches exactes de la passerelle (cotes de construire_tokyo.py) : le corps glisse sur une rampe, les pieds se posent sur les marches.
            var stairs = new GameObject("Marches") { layer = 8 }; const int steps = 28; const float from = 22.2f, to = 29.6f, low = 0.15f, high = 5.2f;
            for (int k = 0; k < steps; k++) foreach (float x in new[] { -6.125f, 6.125f })
            {
                float d = (to - from) / steps, h = (high - low) / steps; var b = stairs.AddComponent<BoxCollider>();
                b.center = new Vector3(x, low + (k + 1) * h - 0.15f, from + (k + 0.5f) * d); b.size = new Vector3(1.65f, 0.3f, d);
            }

            var hero = new GameObject("Héros"); hero.transform.position = new Vector3(-0.68f, 0.03f, -5.5f);
            var body = hero.AddComponent<CharacterController>(); body.height = 1.72f; body.radius = 0.25f; body.center = new Vector3(0, 0.88f, 0); body.stepOffset = 0.32f; body.skinWidth = 0.02f; body.slopeLimit = 50;
            hero.layer = 2;                                           // Ignore Raycast : ni la caméra ni les pieds ne touchent le héros
            var control = hero.AddComponent<HeroController>();
            var model = Body("Heros", hero.transform, 0.0028f); model.transform.localPosition = new Vector3(0, -0.02f, 0);
            var anim = model.AddComponent<HeroAnimator>(); anim.idle = Clip("Heros", "Repos"); anim.walk = Clip("Heros", "Marche"); anim.run = Clip("Heros", "Course"); anim.jump = Clip("Heros", "Saut"); anim.hero = control;

            var camera = new GameObject("Caméra") { tag = "MainCamera" }.AddComponent<Camera>(); camera.gameObject.AddComponent<AudioListener>();
            camera.fieldOfView = 45; camera.nearClipPlane = 0.1f; camera.farClipPlane = 700; camera.clearFlags = CameraClearFlags.Skybox; camera.allowHDR = true; camera.GetUniversalAdditionalCameraData().renderPostProcessing = true;
            camera.transform.position = new Vector3(-0.78f, 1.66f, -9.2f); camera.transform.LookAt(new Vector3(-0.6f, 0.68f, 0));
            var hud = new GameObject("Interface").AddComponent<Hud>(); hud.hero = anim; hud.transformCam = camera.transform;
            hud.police = Load<Font>(Art + "Police.otf"); hud.map = Load<Texture2D>(Art + "Tokyo-carte.png"); Texture2D Icon(string n) { return Load<Texture2D>(Art + "icone-" + n + ".png"); }
            hud.talkIcon = Icon("parler"); hud.jumpIcon = Icon("saut"); hud.runIcon = Icon("course"); hud.exitIcon = Icon("sortir"); hud.arrowIcon = Icon("fleche"); hud.ringIcon = Icon("anneau");
            var view = camera.gameObject.AddComponent<FollowCamera>(); view.hud = hud; view.hero = control; view.rooms = new[] { new Bounds(new Vector3(-11.1f, 1.5f, 21), new Vector3(7, 4, 7.8f)) };
            control.hud = hud; control.cam = camera.transform;

            // Halo des enseignes.
            var profile = AssetDatabase.LoadAssetAtPath<VolumeProfile>("Assets/Settings/Halo.asset");
            if (profile == null) { profile = ScriptableObject.CreateInstance<VolumeProfile>(); AssetDatabase.CreateAsset(profile, "Assets/Settings/Halo.asset"); var b = profile.Add<Bloom>(true); b.name = "Bloom"; AssetDatabase.AddObjectToAsset(b, profile); }
            if (profile.TryGet(out Bloom bloom)) { bloom.threshold.Override(0.78f); bloom.intensity.Override(0.55f); bloom.scatter.Override(0.66f); bloom.tint.Override(new Color(1, 0.95f, 0.9f)); EditorUtility.SetDirty(bloom); }
            var volume = new GameObject("Halo").AddComponent<Volume>(); volume.isGlobal = true; volume.sharedProfile = profile; EditorUtility.SetDirty(profile);

            // Circulation : on roule à gauche, donc la file de droite vient vers nous.
            var traffic = new GameObject("Circulation").AddComponent<Traffic>(); traffic.hero = hero.transform; traffic.train = models["Tokyo_Train"];
            void Car(string kind, float x, float z)
            {
                var car = UnityEngine.Object.Instantiate(models["Tokyo_Voiture_" + kind].gameObject, traffic.transform).transform; car.name = kind;
                car.SetPositionAndRotation(new Vector3(x, 0, z), models["Tokyo_Voiture_" + kind].rotation); if (x < 0) car.Rotate(Vector3.up, 180, Space.World);
                var hit = car.gameObject.AddComponent<BoxCollider>(); hit.center = car.InverseTransformPoint(car.position + Vector3.up * 0.75f); Vector3 size = car.InverseTransformVector(new Vector3(1.8f, 1.4f, 4.4f)); hit.size = new Vector3(Mathf.Abs(size.x), Mathf.Abs(size.y), Mathf.Abs(size.z)); traffic.cars.Add(car);
            }
            Car("taxi", 2.1f, 13); Car("blanche", 2.1f, 20); Car("bleue", 2.1f, 30); Car("taxi", -2.1f, 24); Car("blanche", -2.1f, -22); Car("bleue", 2.1f, 58);
            foreach (var k in models.Keys.Where(k => k.StartsWith("Tokyo_Voiture")).ToArray()) UnityEngine.Object.DestroyImmediate(models[k].gameObject);

            var cast = JsonUtility.FromJson<Cast>(File.ReadAllText(Art + "personnages.json")).liste.ToDictionary(p => p.nom);
            Passer Someone(string who, string label, Vector3 at, float yaw, bool crosses, params Vector3[] route)
            {
                var go = new GameObject(label); go.transform.SetPositionAndRotation(at, Quaternion.Euler(0, yaw, 0)); go.layer = 2; var b = Body(who, go.transform, 0.0024f);
                var p = b.AddComponent<Passer>(); p.mover = go.transform; p.idle = Clip(who, "Repos"); p.walk = Clip(who, "Marche"); p.stride = cast[who].foulee; p.hero = hero.transform; p.route = route; p.lights = crosses ? traffic : null; traffic.walkers.Add(go.transform);
                var solid = go.AddComponent<CapsuleCollider>(); solid.height = cast[who].taille; solid.radius = 0.22f; solid.center = Vector3.up * cast[who].taille / 2; return p;
            }
            Vector3 V(float x, float z) { return new Vector3(x, 0.15f, z); }
            Someone("Homme1", "Passant chemise claire", V(-6.4f, 7.9f), 150, false);
            Someone("Homme2", "Passant sweat", V(-6.5f, 12), 0, false, V(-6.5f, 12), V(-6.6f, 18.3f), V(-6.5f, 10));
            Someone("Femme1", "Passante pull rose", V(-6.6f, 14.5f), 180, false, V(-6.6f, 14.5f), V(-6.4f, 11.4f), V(-6.6f, 17.6f));
            Someone("Femme2", "Passante jupe bleue", V(5.5f, 18), 180, false, V(5.5f, 18), V(5.5f, 8), V(5.5f, 20.5f));
            Someone("Homme3", "Passant chemise bleue", V(6.3f, 7.9f), -90, true, V(5.6f, 7.9f), V(-8.6f, 7.6f));
            Someone("Femme1", "Cliente de la supérette", V(9.2f, 7.7f), 20, false); Someone("Homme2", "Client de la supérette", V(10, 8), -60, false);

            Someone("Homme3", "Passant devant la supérette", V(6.5f, 13.2f), 70, false); Someone("Femme2", "Passante devant le café", V(-6.5f, 26.5f), 120, false);
            Someone("Homme1", "Passant en face", V(5.9f, 10.5f), 180, false, V(5.9f, 10.5f), V(5.9f, 20), V(5.9f, 7.8f)); Someone("Femme1", "Passante au feu", V(6.7f, 9.9f), -120, false);

            void Talker(string who, string label, Vector3 at, float yaw, ConversationRequest request, float reach)
            {
                var p = Someone(who, label, at, yaw, false); var go = p.mover.gameObject; traffic.walkers.Remove(go.transform);
                var face = new GameObject("Visage").transform; face.SetParent(go.transform, false); face.localPosition = new Vector3(0, cast[who].yeux, 0);
                var m = go.AddComponent<Merchant>(); m.request = request; m.hero = control; m.view = view; m.hud = hud; m.face = face; m.talkDistance = reach;
            }
            Talker("Yuki", "Yuki", V(-12.75f, 20.8f), 90, new ConversationRequest
            {
                situation = "jp-sushi", character = "yuki", displayName = "Yuki", language = "jp", goal = "Commander des sushis au comptoir, en japonais.",
                missions = new[] { "Saluer Yuki (konbanwa)", "Demander ce qu’elle conseille (osusume wa ?)", "Commander deux sushis (… o kudasai)", "Demander l’addition (o-kaikei)" },
                greeting = "いらっしゃいませ！何になさいますか？", translation = "(Bienvenue ! Que désirez-vous ?)"
            }, 4.2f);
            Talker("Artisan", "Ancien Artisan", V(6.0f, -3.5f), -110, new ConversationRequest
            {
                situation = "jp-artisan", character = "artisan", displayName = "Ancien Artisan", language = "jp", goal = "Trouver où aller manger ce soir.",
                missions = new[] { "Le saluer", "Dire que tu es voyageur", "Demander où manger de bons sushis" },
                greeting = "東京へようこそ、旅人さん。何をお探しですか？", translation = "(Bienvenue à Tokyo, voyageur. Que cherches-tu aujourd’hui ?)"
            }, 2.8f);

            EditorSceneManager.SaveScene(scene, ScenePath); EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
        }

        /// Quelques vues fixes. La première a le cadrage exact de la vidéo de référence.
        [MenuItem("Scheherazade/2. Captures")]
        public static void Captures()
        {
            EditorSceneManager.OpenScene(ScenePath); Directory.CreateDirectory("Captures"); UnityEngine.Object.FindAnyObjectByType<Ambiance>().Apply();
            var cam = Camera.main; var hero = GameObject.Find("Héros").transform; var anim = hero.GetComponentInChildren<HeroAnimator>();
            foreach (var p in UnityEngine.Object.FindObjectsByType<Passer>()) (p.route.Length > 1 ? p.walk : p.idle).SampleAnimation(p.gameObject, p.route.Length > 1 ? 0.2f + Mathf.Abs(p.mover.position.x) % 0.5f : 0);
            foreach (var s in UnityEngine.Object.FindObjectsByType<SkinnedMeshRenderer>()) s.forceMatrixRecalculationPerRender = true;
            void View(string name, Vector3 at, float yaw, AnimationClip clip, float phase, Vector3 eye, Vector3 target, float fov = 45)
            {
                hero.SetPositionAndRotation(at, Quaternion.Euler(0, yaw, 0)); clip.SampleAnimation(anim.gameObject, phase * clip.length);
                cam.transform.position = eye; cam.transform.LookAt(target); cam.fieldOfView = fov;
                var rt = new RenderTexture(1920, 1080, 24, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB) { antiAliasing = 4 }; cam.targetTexture = rt; cam.Render(); cam.Render();
                RenderTexture.active = rt; var t = new Texture2D(1920, 1080, TextureFormat.RGB24, false); t.ReadPixels(new Rect(0, 0, 1920, 1080), 0, 0); t.Apply();
                File.WriteAllBytes("Captures/" + name + ".png", t.EncodeToPNG()); cam.targetTexture = null; RenderTexture.active = null;
            }
            View("1-video", new Vector3(-0.68f, 0, -5.5f), 0, anim.walk, 0.7f, new Vector3(-0.78f, 1.66f, -9.2f), new Vector3(-0.6f, 0.68f, 0));
            View("2-bar", new Vector3(-9.6f, 0.15f, 20.8f), -90, anim.idle, 0, new Vector3(-7.9f, 1.75f, 21.5f), new Vector3(-13, 1.25f, 20.4f), 52);
            View("3-yuki", new Vector3(-9.6f, 0.15f, 20.8f), -90, anim.idle, 0, new Vector3(-11.4f, 1.62f, 20.5f), new Vector3(-12.75f, 1.5f, 20.85f), 30);
            View("4-artisan", new Vector3(2.6f, 0, -5), 70, anim.idle, 0, new Vector3(-0.6f, 1.9f, -6.8f), new Vector3(6, 1.2f, -3.4f));
            View("5-passerelle", new Vector3(0, 5.2f, 30.8f), 180, anim.idle, 0, new Vector3(0.7f, 7.2f, 34.2f), new Vector3(0, 4.6f, 20));
            View("6-saut", new Vector3(-0.4f, 0.8f, 2), 20, anim.jump, 0.55f, new Vector3(-3.4f, 1.6f, -0.6f), new Vector3(0, 1.4f, 3));
            View("7-face", new Vector3(-0.6f, 0, -5.8f), 180, anim.idle, 0, new Vector3(-0.2f, 1.5f, -8.2f), new Vector3(-0.6f, 1.0f, -5.8f));
            Debug.Log("TOKYO: captures faites");
        }

        /// Lancer sans -quit : le jeu se joue seul puis ferme Unity (code 0 si tout va bien).
        public static void Essai()
        {
            EditorSceneManager.OpenScene(ScenePath);
            var hud = UnityEngine.Object.FindAnyObjectByType<Hud>(); var test = new GameObject("Essai").AddComponent<AutoTest>(); test.hud = hud; test.anim = hud.hero; test.hero = hud.hero.hero;
            EditorSettings.enterPlayModeOptionsEnabled = true; EditorSettings.enterPlayModeOptions = EnterPlayModeOptions.DisableDomainReload;
            EditorApplication.EnterPlaymode();
        }

        /// Version navigateur, servie par Web/index.html. Sans compression : l'hébergement s'en charge.
        public static void Web()
        {
            Directory.CreateDirectory("Build"); PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled; PlayerSettings.WebGL.nameFilesAsHashes = false; PlayerSettings.WebGL.dataCaching = false;
            PlayerSettings.WebGL.exceptionSupport = WebGLExceptionSupport.None; PlayerSettings.WebGL.template = "APPLICATION:Minimal"; PlayerSettings.SetManagedStrippingLevel(NamedBuildTarget.WebGL, ManagedStrippingLevel.Medium);
            EditorUserBuildSettings.webGLBuildSubtarget = WebGLTextureSubtarget.ASTC;
            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions { scenes = new[] { ScenePath }, target = BuildTarget.WebGL, locationPathName = "Build/jeu", options = BuildOptions.None });
            Debug.Log("TOKYO: version navigateur " + report.summary.result + " " + report.summary.totalSize / 1048576 + " Mo");
            if (Application.isBatchMode) EditorApplication.Exit(report.summary.result == BuildResult.Succeeded ? 0 : 1);
        }

        /// Appli Mac à double-cliquer, pour jouer sans ouvrir Unity.
        [MenuItem("Scheherazade/4. Fabriquer l'appli Mac")]
        public static void Mac()
        {
            Directory.CreateDirectory("Build"); PlayerSettings.fullScreenMode = FullScreenMode.Windowed; PlayerSettings.defaultScreenWidth = 1280; PlayerSettings.defaultScreenHeight = 720; PlayerSettings.resizableWindow = true;
            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions { scenes = new[] { ScenePath }, target = BuildTarget.StandaloneOSX, locationPathName = "Build/Scheherazade-Tokyo.app", options = BuildOptions.None });
            Debug.Log("TOKYO: appli Mac " + report.summary.result + " " + report.summary.totalSize / 1048576 + " Mo");
            if (Application.isBatchMode) EditorApplication.Exit(report.summary.result == BuildResult.Succeeded ? 0 : 1);
        }

        [MenuItem("Scheherazade/3. Fabriquer l'appli Android")]
        public static void Apk()
        {
            Directory.CreateDirectory("Build");
            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions { scenes = new[] { ScenePath }, target = BuildTarget.Android, locationPathName = "Build/Scheherazade-Tokyo.apk", options = BuildOptions.None });
            Debug.Log("TOKYO: appli " + report.summary.result + " " + report.summary.totalSize / 1048576 + " Mo");
            if (Application.isBatchMode) EditorApplication.Exit(report.summary.result == BuildResult.Succeeded ? 0 : 1);
        }
    }
}
