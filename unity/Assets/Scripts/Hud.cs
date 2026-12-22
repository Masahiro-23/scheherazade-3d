using System;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace Scheherazade
{
    /// Joystick à gauche, regard à droite, bouton Parler, sous-titres. Tout est créé au lancement, rien à régler à la main.
    public class Hud : MonoBehaviour
    {
        public HeroAnimator hero;
        public event Action TalkPressed, LeavePressed;
        public Transform transformCam;
        /// Joystick simulé, pour l'essai automatique.
        [NonSerialized] public Vector2? Auto;
        public void PressTalk() { if (TalkPressed != null) TalkPressed(); }

        class TouchZone : MonoBehaviour, IPointerDownHandler, IDragHandler, IPointerUpHandler
        {
            public Action<PointerEventData> down, drag, up;
            public void OnPointerDown(PointerEventData e) { if (down != null) down(e); }
            public void OnDrag(PointerEventData e) { if (drag != null) drag(e); }
            public void OnPointerUp(PointerEventData e) { if (up != null) up(e); }
        }

        const float StickRadius = 130;
        static readonly Color Ink = new Color(0.10f, 0.09f, 0.14f, 0.82f), Cream = new Color(0.98f, 0.93f, 0.82f), Gold = new Color(0.93f, 0.68f, 0.25f);

        Font font; Canvas canvas; RectTransform safe, ring, knob; Vector2 stick, look; int stickFinger = int.MinValue; Vector2 stickOrigin;
        GameObject talkButton, panel; Text talkLabel, subtitle, goal, meter; Text[] missions = new Text[0]; RectTransform missionList;
        string lastSpeaker; float smooth = 1 / 60f, meterTime; Sprite disc;

        public Vector2 Move
        {
            get
            {
                if (Auto.HasValue) return Auto.Value;
                Vector2 keys = new Vector2(Input.GetAxisRaw("Horizontal"), Input.GetAxisRaw("Vertical"));
                if (keys.sqrMagnitude < 0.01f) return stick;
                return keys.normalized * (Input.GetKey(KeyCode.LeftShift) ? 1 : 0.55f);
            }
        }

        public Vector2 TakeLook() { Vector2 v = look; look = Vector2.zero; return v; }

        void Awake()
        {
            Application.targetFrameRate = 60; Screen.sleepTimeout = SleepTimeout.NeverSleep;
            font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf"); disc = Disc();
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
            ring = Picture("Anneau", safe, disc, new Color(1, 1, 1, 0.16f), new Vector2(0, 0), new Vector2(250, 230), new Vector2(260, 260)).rectTransform;
            knob = Picture("Pouce", ring, disc, new Color(1, 1, 1, 0.55f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(110, 110)).rectTransform;
            meter = Label("Compteur", safe, "", 26, TextAnchor.UpperRight, new Vector2(1, 1), new Vector2(-240, -40), new Vector2(440, 60)); meter.color = new Color(1, 1, 1, 0.75f);

            talkButton = Button("Parler", safe, Gold, new Vector2(1, 0), new Vector2(-280, 230), new Vector2(380, 130), () => { if (TalkPressed != null) TalkPressed(); }, out talkLabel);
            talkButton.SetActive(false);

            panel = Rect("Conversation", safe, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero).gameObject;
            var box = Picture("Sous-titres", panel.transform, null, Ink, new Vector2(0.5f, 0), new Vector2(0, 150), new Vector2(1160, 210)).rectTransform;
            subtitle = Label("Texte", box, "", 40, TextAnchor.MiddleCenter, new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(1090, 190));
            missionList = Picture("Missions", panel.transform, null, Ink, new Vector2(0, 1), new Vector2(330, -210), new Vector2(600, 360)).rectTransform;
            goal = Label("But", missionList, "", 28, TextAnchor.UpperLeft, new Vector2(0.5f, 1), new Vector2(0, -60), new Vector2(550, 90)); goal.color = Gold;
            Text leave; Button("Partir", panel.transform, Cream, new Vector2(1, 0), new Vector2(-190, 130), new Vector2(280, 110), () => { if (LeavePressed != null) LeavePressed(); }, out leave); leave.text = "Partir";
            panel.SetActive(false);
        }

        void ReleaseStick() { stickFinger = int.MinValue; stick = Vector2.zero; if (knob != null) knob.anchoredPosition = Vector2.zero; if (ring != null) ring.anchoredPosition = new Vector2(250, 230); }
        void OnApplicationFocus(bool focus) { if (!focus) ReleaseStick(); }

        void Update()
        {
            if (Input.GetKeyDown(KeyCode.E) && TalkPressed != null) TalkPressed();
            if (Input.GetKeyDown(KeyCode.Escape) && LeavePressed != null) LeavePressed();   // bouton Retour d'Android
            smooth = Mathf.Lerp(smooth, Time.unscaledDeltaTime, 0.05f); meterTime += Time.unscaledDeltaTime;
            if (meterTime > 0.5f)
            {
                meterTime = 0; FitSafeArea();
                meter.text = Mathf.RoundToInt(1 / Mathf.Max(smooth, 1e-4f)) + " images/s   pied d’appui " + (hero == null ? 0 : hero.SlipCmPerSecond).ToString("0.0") + " cm/s";
            }
        }

        public void ShowTalk(bool visible, string who) { if (talkButton.activeSelf != visible) { talkButton.SetActive(visible); talkLabel.text = "Parler à " + who; } }

        public void OpenConversation(ConversationRequest request)
        {
            ReleaseStick(); ring.gameObject.SetActive(false); panel.SetActive(true); lastSpeaker = null; subtitle.text = "…"; goal.text = request.goal;
            foreach (var m in missions) Destroy(m.gameObject);
            missions = new Text[request.missions.Length];
            for (int k = 0; k < missions.Length; k++) missions[k] = Label("Mission", missionList, "○  " + request.missions[k], 26, TextAnchor.UpperLeft, new Vector2(0.5f, 1), new Vector2(0, -140 - 54 * k), new Vector2(550, 48));
        }

        public void CloseConversation() { panel.SetActive(false); ring.gameObject.SetActive(true); }
        public void CheckMission(int index) { if (index >= 0 && index < missions.Length) { missions[index].text = "✓" + missions[index].text.Substring(1); missions[index].color = Gold; } }

        public void AddSubtitle(string who, string text)
        {
            if (who != lastSpeaker || subtitle.text == "…" || subtitle.text.Length > 170) subtitle.text = who == null ? "" : who + " : ";
            lastSpeaker = who; subtitle.text += text;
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
