using System;
using System.Collections;
using UnityEngine;

namespace Scheherazade
{
    /// Ce que le jeu demande à la conversation. Les identifiants sont ceux de l'appli web (src/situations.js, src/characters.js).
    [Serializable]
    public class ConversationRequest
    {
        public string situation = "jp-sushi", character = "yuki", displayName = "Yuki", language = "jp", level = "A1";
        public string goal = "Commander des sushis au comptoir.";
        public string[] missions = { };
        /// Premier mot du personnage, puis sa traduction. Tout le reste vient de la vraie conversation.
        public string greeting = "", translation = "";
    }

    public enum Speaker { Learner, Character }

    /// LA PRISE : la conversation vocale de l'étape 1 se branche ici, et nulle part ailleurs.
    /// Même découpage que LiveSession dans src/live.js : ready, userText, botText, audio, interrupted, turnComplete, tool, fatal.
    public interface IConversation
    {
        event Action Ready;
        event Action<Speaker, string> Said;      // userText / botText : morceaux de sous-titres
        event Action<float[]> Voice;             // audio : échantillons mono à 24 kHz
        event Action Interrupted;                // on lui a coupé la parole : il faut vider le son en attente
        event Action TurnComplete;
        event Action<int> MissionDone;           // numéro de la mission réussie, à partir de 0
        event Action<string> Failed;             // message en français, à montrer tel quel
        void Open(ConversationRequest request);
        void SendMicrophone(float[] mono16k);    // vide tant que NeedsMicrophone est faux
        bool NeedsMicrophone { get; }
        void Close();
    }

    /// Remplaçant muet, pour essayer le quartier avant que la vraie voix soit branchée. Il n'imite pas l'IA : il le dit.
    public class PlaceholderConversation : MonoBehaviour, IConversation
    {
        public event Action Ready;
        public event Action<Speaker, string> Said;
        public event Action TurnComplete;
#pragma warning disable 0067
        public event Action<float[]> Voice;
        public event Action Interrupted;
        public event Action<int> MissionDone;
        public event Action<string> Failed;
#pragma warning restore 0067
        public bool NeedsMicrophone { get { return false; } }

        public void Open(ConversationRequest request) { StopAllCoroutines(); StartCoroutine(Play(request)); }
        public void SendMicrophone(float[] mono16k) { }
        public void Close() { StopAllCoroutines(); }

        IEnumerator Play(ConversationRequest request)
        {
            yield return new WaitForSeconds(0.4f);
            if (Ready != null) Ready();
            Say(request.greeting + "\n" + request.translation); yield return new WaitForSeconds(3.5f);
            Say("\n(La vraie voix de " + request.displayName + " se branchera ici.)");
            if (TurnComplete != null) TurnComplete();
        }

        void Say(string text) { if (Said != null) Said(Speaker.Character, text); }
    }
}
