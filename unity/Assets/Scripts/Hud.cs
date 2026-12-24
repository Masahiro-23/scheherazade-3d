using System;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace Scheherazade
{
    /// L'interface de la vidéo : mini-carte ronde, joystick, boutons ronds Parler, Sauter, Courir, sous-titres. Tout est créé au lancement, rien à régler à la main.
    public class Hud : MonoBehaviour
    {
        public HeroAnimator hero;
        public event Action TalkPressed, LeavePressed;
        public Transform transformCam;
        /// Joystick simulé, pour l'essai automatique.
        [NonSerialized] public Vector2? Auto;
        public void PressTalk() { if (TalkPressed != null) TalkPressed(); }
        public void PressLeave() { if (LeavePressed != null) LeavePressed(); }
        public void PressJump() { jump = true; }
        public bool TakeJump() { bool v = jump; jump = false; return v; }

        [Header("Images")]
        public Font police;
        public Texture2D map, talkIcon, jumpIcon, runIcon, exitIcon, arrowIcon, ringIcon;
        /// La carte couvre mapSize mètres, centrée sur mapCentre (x, z).
        public Vector2 mapCentre = new Vector2(0, 5); public float mapSize = 120, mapSpan = 62;
        public bool showMeter = true;

        class TouchZone : MonoBehaviour, IPointerDownHandler, IDragHandler, IPointerUpHandler
        {
            public Action<PointerEventData> down, drag, up;
            public void OnPointerDown(PointerEventData e) { if (down != null) down(e); }
            public void OnDrag(PointerEventData e) { if (drag != null) drag(e); }
            public void OnPointerUp(PointerEventData e) { if (up != null) up(e); }
        }

        const float StickRadius = 130;
        static readonly Color Ink = new Color(0.10f, 0.09f, 0.14f, 0.82f), Cream = new Color(0.98f, 0.93f, 0.82f), Gold = new Color(0.93f, 0.68f, 0.25f), Glass = new Color(0.16f, 0.17f, 0.21f, 0.55f);

        Font font; Canvas canvas; RectTransform safe, ring, knob; Vector2 stick, look; int stickFinger = int.MinValue; Vector2 stickOrigin;
        GameObject talkButton, runButton, playing, panel; Text talkLabel, subtitle, goal, meter; Text[] missions = new Text[0]; RectTransform missionList;
        string lastSpeaker; float smooth = 1 / 60f, meterTime; Sprite disc; bool jump, running; string offered; CanvasGroup talkGroup, labelGroup; RawImage mapImage; RectTransform arrow; Image runBack;

        public Vector2 Move
        {
            get
            {
                if (Auto.HasValue) return Auto.Value;
                Vector2 keys = new Vector2(Input.GetAxisRaw("Horizontal"), Input.GetAxisRaw("Vertical"));
                if (keys.sqrMagnitude < 0.01f) return stick * (running ? 1 : 0.62f);      // sans le bouton Courir, le joystick marche
                return keys.normalized * (running || Input.GetKey(KeyCode.LeftShift) ? 1 : 0.55f);
            }
        }

        public Vector2 TakeLook() { Vector2 v = look; look = Vector2.zero; return v; }

        void Awake()
        {
            Application.targetFrameRate = 60; Screen.sleepTimeout = SleepTimeout.NeverSleep;
            font = police != null ? police : Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf"); disc = Disc();
            if (FindAnyObjectByType<EventSystem>() == null) new GameObject("EventSystem", typeof(EventSystem), typeof(StandaloneInputModule));
            canvas = gameObject.AddComponent<Canvas>(); canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            var scaler = gameObject.AddComponent<CanvasScaler>(); scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1920, 1080); scaler.matchWidthOrHeight = 1;
            gameObject.AddComponent<GraphicRaycaster>();

            var right = Zone("Regard", 0.42f, 1); right.drag = e => look += e.delta * (150f / Screen.height);
            var left = Zone("Joystick", 0, 0.42f);
            left.down = e => { if (stickFinger != int.MinValue) return; stickFinger = e.pointerId; stickOrigin = e.position; ring.position = e.position; };
            left.drag = e => { if (e.pointerId == stickFinger) { stick = Vector2.ClampMagnitude((e.position - stickOrigin) / (StickRadius * canvas.scaleFactor), 1); knob.anchoredPosition = stick * StickRadius; } };
            left.up = e => { if (e.pointerId == stickFinger) ReleaseStick(); };

            safe = Rect("Zone sûre", transform, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero); FitSafeArea();
            playing = Rect("Jeu", safe, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero).gameObject; Transform play = playing.transform;
            ring = Picture("Anneau", play, Icon(ringIcon), new Color(1, 1, 1, 0.38f), new Vector2(0, 0), new Vector2(250, 250), new Vector2(264, 264)).rectTransform;
            Picture("Fond", ring, disc, new Color(0.05f, 0.06f, 0.09f, 0.22f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(250, 250));
            knob = Picture("Pouce", ring, disc, new Color(1, 1, 1, 0.78f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(84, 84)).rectTransform;
            meter = Label("Compteur", play, "", 22, TextAnchor.UpperRight, new Vector2(1, 1), new Vector2(-250, -46), new Vector2(460, 50)); meter.color = new Color(1, 1, 1, 0.6f);

            // Mêmes places que dans la vidéo : saut en haut, Parler au milieu, course en bas.
            RoundButton("Sauter", play, jumpIcon, new Vector2(-156, 320), 124, () => jump = true);
            runButton = RoundButton("Courir", play, runIcon, new Vector2(-156, 128), 124, () => { running = !running; runBack.color = running ? new Color(0.93f, 0.68f, 0.25f, 0.75f) : Glass; });
            runBack = runButton.GetComponent<Image>();
            talkButton = RoundButton("Parler", play, talkIcon, new Vector2(-310, 222), 150, PressTalk); talkGroup = talkButton.AddComponent<CanvasGroup>();
            var tag = Picture("Étiquette", talkButton.transform, null, new Color(0.05f, 0.05f, 0.08f, 0.72f), new Vector2(0, 0.5f), new Vector2(-150, 0), new Vector2(270, 52)); labelGroup = tag.gameObject.AddComponent<CanvasGroup>();
            talkLabel = Label("Libellé", tag.transform, "", 28, TextAnchor.MiddleCenter, new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(262, 50)); labelGroup.alpha = 0; talkGroup.alpha = 0.55f;

            // Mini-carte : le nord reste en haut, la carte défile sous la flèche.
            var disque = Picture("Mini-carte", play, disc, Color.white, new Vector2(0, 1), new Vector2(200, -166), new Vector2(236, 236)); disque.gameObject.AddComponent<Mask>().showMaskGraphic = false;
            mapImage = Rect("Carte", disque.transform, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero).gameObject.AddComponent<RawImage>(); mapImage.texture = map; mapImage.color = new Color(1, 1, 1, 0.82f); mapImage.raycastTarget = false;
            Picture("Bord", play, Icon(ringIcon), new Color(0.85f, 0.88f, 0.92f, 0.7f), new Vector2(0, 1), new Vector2(200, -166), new Vector2(246, 246));
            arrow = Picture("Flèche", play, Icon(arrowIcon), new Color(0.45f, 0.82f, 1), new Vector2(0, 1), new Vector2(200, -166), new Vector2(30, 32)).rectTransform;
            var nord = Label("Nord", play, "N", 24, TextAnchor.MiddleCenter, new Vector2(0, 1), new Vector2(200, -64), new Vector2(40, 32)); nord.fontStyle = FontStyle.Bold; nord.color = Color.white;
            RoundButton("Quitter", play, exitIcon, new Vector2(70, 1010), 56, Leave, true);

            panel = Rect("Conversation", safe, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero).gameObject;
            var box = Picture("Sous-titres", panel.transform, null, Ink, new Vector2(0.5f, 0), new Vector2(0, 150), new Vector2(1160, 210)).rectTransform;
            subtitle = Label("Texte", box, "", 40, TextAnchor.MiddleCenter, new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(1090, 190));
            missionList = Picture("Missions", panel.transform, null, Ink, new Vector2(0, 1), new Vector2(385, -190), new Vector2(710, 320)).rectTransform;
            goal = Label("But", missionList, "", 28, TextAnchor.UpperLeft, new Vector2(0.5f, 1), new Vector2(0, -52), new Vector2(660, 60)); goal.color = Gold;
            Text leave; Button("Partir", panel.transform, Cream, new Vector2(1, 0), new Vector2(-190, 130), new Vector2(280, 110), () => { if (LeavePressed != null) LeavePressed(); }, out leave); leave.text = "Partir";
            panel.SetActive(false);
        }

        /// Dans un navigateur, on ne peut pas fermer le jeu : le bouton ramène au départ.
        void Leave()
        {
            #if UNITY_WEBGL
            hero.hero.Place(hero.hero.home, hero.hero.homeYaw);
            #else
            Application.Quit();
            #endif
        }

        void ReleaseStick() { stickFinger = int.MinValue; stick = Vector2.zero; if (knob != null) knob.anchoredPosition = Vector2.zero; if (ring != null) ring.anchoredPosition = new Vector2(250, 250); }
        void OnApplicationFocus(bool focus) { if (!focus) ReleaseStick(); }

        void Update()
        {
            if (Input.GetKeyDown(KeyCode.E) && TalkPressed != null) TalkPressed();
            if (Input.GetKeyDown(KeyCode.Space)) jump = true;
            if (Input.GetKeyDown(KeyCode.Escape) && LeavePressed != null) LeavePressed();   // bouton Retour d'Android
            smooth = Mathf.Lerp(smooth, Time.unscaledDeltaTime, 0.05f); meterTime += Time.unscaledDeltaTime;
            if (meterTime > 0.5f)
            {
                meterTime = 0; FitSafeArea();
                meter.text = !showMeter ? "" : Mathf.RoundToInt(1 / Mathf.Max(smooth, 1e-4f)) + " images/s   pied d’appui " + (hero == null ? 0 : hero.SlipCmPerSecond).ToString("0.0") + " cm/s";
            }
        }

/// À appeler à chaque image tant que quelqu'un est à portée de voix.
        public void OfferTalk(string who) { offered = who; }

        void LateUpdate()
        {
            float k = 1 - Mathf.Exp(-Time.unscaledDeltaTime * 12); bool near = offered != null;
            if (near) talkLabel.text = "Parler à " + offered;
            talkGroup.alpha = Mathf.Lerp(talkGroup.alpha, near ? 1 : 0.55f, k); labelGroup.alpha = Mathf.Lerp(labelGroup.alpha, near ? 1 : 0, k); offered = null;
            if (hero == null || map == null) return;
            Vector3 p = hero.transform.position; float w = mapSpan / mapSize;
            mapImage.uvRect = new Rect((p.x - mapCentre.x) / mapSize + 0.5f - w / 2, (p.z - mapCentre.y) / mapSize + 0.5f - w / 2, w, w);
            arrow.localRotation = Quaternion.Euler(0, 0, -hero.transform.eulerAngles.y);
        }

        public void OpenConversation(ConversationRequest request)
        {
            ReleaseStick(); playing.SetActive(false); panel.SetActive(true); lastSpeaker = null; subtitle.text = "…"; goal.text = request.goal;
            foreach (var m in missions) Destroy(m.gameObject);
            missions = new Text[request.missions.Length];
            for (int k = 0; k < missions.Length; k++) missions[k] = Label("Mission", missionList, "○  " + request.missions[k], 26, TextAnchor.UpperLeft, new Vector2(0.5f, 1), new Vector2(0, -122 - 52 * k), new Vector2(660, 44));
        }

        public void CloseConversation() { panel.SetActive(false); playing.SetActive(true); }
        public void CheckMission(int index) { if (index >= 0 && index < missions.Length) { missions[index].text = "✓" + missions[index].text.Substring(1); missions[index].color = Gold; } }

        public void AddSubtitle(string who, string text)
        {
            if (who != lastSpeaker || subtitle.text == "…" || subtitle.text.Length > 170) subtitle.text = who == null ? "" : who + " : ";
            lastSpeaker = who; subtitle.text += text;
        }

        /// Image du jeu avec l'interface, même sans fenêtre (essais automatiques).
        public void Photo(Camera cam, string path, int w = 1920, int h = 1080)
        {
            var rt = new RenderTexture(w, h, 24, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB); cam.targetTexture = rt;
            canvas.renderMode = RenderMode.ScreenSpaceCamera; canvas.worldCamera = cam; canvas.planeDistance = 0.2f; Canvas.ForceUpdateCanvases(); cam.Render(); cam.Render();
            RenderTexture.active = rt; var t = new Texture2D(w, h, TextureFormat.RGB24, false); t.ReadPixels(new Rect(0, 0, w, h), 0, 0); t.Apply();
            System.IO.File.WriteAllBytes(path, t.EncodeToPNG()); RenderTexture.active = null; cam.targetTexture = null; canvas.renderMode = RenderMode.ScreenSpaceOverlay; Destroy(t); rt.Release();
        }

        void FitSafeArea()
        {
            Rect a = Screen.safeArea; if (Screen.width <= 0 || Screen.height <= 0) return;
            safe.anchorMin = new Vector2(a.xMin / Screen.width, a.yMin / Screen.height); safe.anchorMax = new Vector2(a.xMax / Screen.width, a.yMax / Screen.height);
        }

        TouchZone Zone(string name, float x0, float x1)
        {
            var rect = Rect(name, transform, new Vector2(x0, 0), new Vector2(x1, 1), Vector2.zero, Vector2.zero);
            rect.gameObject.AddComponent<Image>().color = Color.clear; return rect.gameObject.AddComponent<TouchZone>();
        }

        static RectTransform Rect(string name, Transform parent, Vector2 min, Vector2 max, Vector2 position, Vector2 size)
        {
            var r = new GameObject(name, typeof(RectTransform)).GetComponent<RectTransform>(); r.SetParent(parent, false);
            r.anchorMin = min; r.anchorMax = max; r.anchoredPosition = position; r.sizeDelta = size; return r;
        }

        static Image Picture(string name, Transform parent, Sprite sprite, Color color, Vector2 anchor, Vector2 position, Vector2 size)
        {
            var p = Rect(name, parent, anchor, anchor, position, size).gameObject.AddComponent<Image>(); p.sprite = sprite; p.color = color; p.raycastTarget = false; return p;
        }

        Text Label(string name, Transform parent, string text, int size, TextAnchor align, Vector2 anchor, Vector2 position, Vector2 box)
        {
            var t = Rect(name, parent, anchor, anchor, position, box).gameObject.AddComponent<Text>();
            t.font = font; t.text = text; t.fontSize = size; t.alignment = align; t.color = Cream; t.raycastTarget = false; return t;
        }

        GameObject Button(string name, Transform parent, Color color, Vector2 anchor, Vector2 position, Vector2 size, Action click, out Text label)
        {
            var image = Picture(name, parent, null, color, anchor, position, size); image.raycastTarget = true;
            image.gameObject.AddComponent<Button>().onClick.AddListener(() => click());
            label = Label("Libellé", image.transform, name, 40, TextAnchor.MiddleCenter, new Vector2(0.5f, 0.5f), Vector2.zero, size); label.color = new Color(0.13f, 0.10f, 0.12f);
            return image.gameObject;
        }

        /// Bouton de verre rond avec un liseré et une icône blanche, comme dans la vidéo.
        GameObject RoundButton(string name, Transform parent, Texture2D icon, Vector2 position, float size, Action click, bool left = false)
        {
            var anchor = left ? Vector2.zero : new Vector2(1, 0);
            var back = Picture(name, parent, disc, Glass, anchor, position, new Vector2(size, size)); back.raycastTarget = true; back.gameObject.AddComponent<Button>().onClick.AddListener(() => click());
            Picture("Liseré", back.transform, Icon(ringIcon), new Color(1, 0.97f, 0.88f, 0.75f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(size, size));
            Picture("Icône", back.transform, Icon(icon), Color.white, new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(size, size) * 0.6f); return back.gameObject;
        }

        static Sprite Icon(Texture2D t) { return t == null ? null : Sprite.Create(t, new Rect(0, 0, t.width, t.height), new Vector2(0.5f, 0.5f)); }

        static Sprite Disc()
        {
            const int n = 128; var tex = new Texture2D(n, n, TextureFormat.RGBA32, false); var px = new Color32[n * n];
            for (int y = 0; y < n; y++) for (int x = 0; x < n; x++)
            {
                float d = new Vector2(x - 63.5f, y - 63.5f).magnitude; px[y * n + x] = new Color32(255, 255, 255, (byte)(Mathf.Clamp01(62.5f - d) * 255));
            }
            tex.SetPixels32(px); tex.Apply(); return Sprite.Create(tex, new Rect(0, 0, n, n), new Vector2(0.5f, 0.5f));
        }
    }
}
