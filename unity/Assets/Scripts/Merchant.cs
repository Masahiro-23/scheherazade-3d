using UnityEngine;

namespace Scheherazade
{
    /// Le marchand : il se tourne vers le visiteur, respire, et ouvre la conversation.
    public class Merchant : MonoBehaviour
    {
        public ConversationRequest request = new ConversationRequest();
        public HeroController hero;
        public FollowCamera view;
        public Hud hud;
        public Transform face;
        public float talkDistance = 3.4f;

        IConversation talk;
        float homeYaw; bool open;

        void Start()
        {
            homeYaw = transform.eulerAngles.y;
            talk = GetComponent<IConversation>();
            if (talk == null) talk = gameObject.AddComponent<PlaceholderConversation>();
            talk.Said += (who, text) => hud.AddSubtitle(who == Speaker.Character ? request.displayName : "Toi", text);
            talk.MissionDone += index => hud.CheckMission(index);
            talk.Failed += message => hud.AddSubtitle(null, message);
            hud.TalkPressed += Begin; hud.LeavePressed += End;
        }

        void Begin()
        {
            if (open || !InReach()) return;
            open = true; hero.Frozen = true; view.focus = face;
            hud.OpenConversation(request); talk.Open(request);
        }

        void End()
        {
            if (!open) return;
            open = false; hero.Frozen = false; view.focus = null; talk.Close(); hud.CloseConversation();
        }

        bool InReach()
        {
            Vector3 d = hero.transform.position - transform.position; d.y = 0;
            return d.magnitude < talkDistance;
        }

        void Update()
        {
            bool near = InReach();
            hud.ShowTalk(near && !open, request.displayName);
            float yaw = homeYaw;
            if (near) { Vector3 d = hero.transform.position - transform.position; yaw = Mathf.Atan2(d.x, d.z) * Mathf.Rad2Deg; }
            if (open) hero.FaceTowards(transform.position);
            transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.Euler(0, yaw, 0), 1 - Mathf.Exp(-Time.deltaTime * 4));
            transform.localScale = new Vector3(1, 1 + 0.006f * Mathf.Sin(Time.time * 1.7f), 1);
        }
    }
}
