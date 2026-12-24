using System.Collections.Generic;
using UnityEngine;

namespace Scheherazade
{
    /// Voitures dans les deux sens et train sur le viaduc. Une voiture s'arrête devant le héros ou derrière celle qui la précède.
    public class Traffic : MonoBehaviour
    {
        public Transform hero, train;
        public List<Transform> cars = new List<Transform>();
        public float lane = 2.1f, speed = 6.5f, from = 85, to = -40;

        /// Feu du carrefour : arrêt pour les voitures, puis passage. Lignes d'arrêt de chaque côté.
        public float red = 16, green = 11, stopNorth = 10.6f, stopSouth = -4.6f;
        public List<Transform> walkers = new List<Transform>();
        public float TimeToCross { get { return Mathf.Max(0, red - Mathf.Repeat(clock, red + green)); } }

        float[] pace; float trainTime = 6, clock;

        void Start() { pace = new float[cars.Count]; }

        void Update()
        {
            float dt = Time.deltaTime; clock += dt; bool stop = TimeToCross > 0;
            for (int k = 0; k < cars.Count; k++)
            {
                Transform car = cars[k]; Vector3 p = car.position; float way = p.x > 0 ? -1 : 1, free = 40;      // à droite on vient vers nous, à gauche on s'éloigne (on roule à gauche au Japon)
                Vector3 h = hero.position - p;
                if (Mathf.Abs(h.x) < 1.7f && h.z * way > 0 && hero.position.y < 2) free = Mathf.Min(free, h.z * way - 4.2f);
                float line = ((way < 0 ? stopNorth : stopSouth) - p.z) * way - 2.4f;      // du nez de la voiture à la ligne
                if (stop && line > -0.6f) free = Mathf.Min(free, Mathf.Max(line, 0));
                foreach (var one in walkers)
                {
                    float ahead = (one.position.z - p.z) * way; if (Mathf.Abs(one.position.x - p.x) < 2.2f && ahead > 0) free = Mathf.Min(free, ahead - 4.2f);
                }
                for (int j = 0; j < cars.Count; j++)
                {
                    float d = (cars[j].position.z - p.z) * way;
                    if (j != k && cars[j].position.x * p.x > 0 && d > 0) free = Mathf.Min(free, d - 7);
                }
                float want = Mathf.Clamp(free * 0.9f, 0, speed); pace[k] = Mathf.MoveTowards(pace[k], want, (want < pace[k] ? 9 : 2.5f) * dt);
                p.z += way * pace[k] * dt;
                if (way < 0 && p.z < to) p.z = Clear(k, from, 1); else if (way > 0 && p.z > from) p.z = Clear(k, to, -1);
                car.position = p;
            }
            if (train == null) return;
            trainTime += dt; float t = Mathf.Repeat(trainTime, 28);
            Vector3 q = train.position; q.x = -165 + t * 14; train.position = q;
        }

        /// Repart derrière la dernière voiture de sa file.
        float Clear(int k, float z, int side)
        {
            for (int j = 0; j < cars.Count; j++) if (j != k && cars[j].position.x * cars[k].position.x > 0) z = side > 0 ? Mathf.Max(z, cars[j].position.z + 9) : Mathf.Min(z, cars[j].position.z - 9);
            return z;
        }
    }
}
