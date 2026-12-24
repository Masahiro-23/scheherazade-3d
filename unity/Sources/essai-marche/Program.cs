// Mesure le glissement du pied d'appui sans Unity : dotnet run
using System; using System.IO; using System.Linq; using UnityEngine; using Scheherazade;
var lines = File.ReadAllLines("pieds.txt"); int[] N = lines[0].Split(' ').Select(int.Parse).ToArray();
var rows = lines.Skip(1).Select(l => l.Split(' ').Select(v => float.Parse(v, System.Globalization.CultureInfo.InvariantCulture)).ToArray()).ToArray();
Vector3 At(int start, int n, float phase, int side) {
    float f = phase * n; int i = Math.Min((int)f, n - 1); float k = f - i; int o = side * 3;
    var a = rows[start + i]; var b = rows[start + i + 1];
    return new Vector3(a[o] + (b[o] - a[o]) * k, a[o+1] + (b[o+1] - a[o+1]) * k, a[o+2] + (b[o+2] - a[o+2]) * k);
}
Vector3 Rot(Vector3 v, float h) => new Vector3(v.x * MathF.Cos(h) + v.z * MathF.Sin(h), v.y, -v.x * MathF.Sin(h) + v.z * MathF.Cos(h));
void Trial(string name, Func<float, float> target, Func<float, float> turn, float dur, float dt) {
    var g = new GaitSolver(); var locks = new[] { new FootLock(), new FootLock() };
    Vector3 pos = default; float speed = 0, head = 0, raw = 0, fixd = 0, planted = 0, worst = 0, jump = 0, pullMax = 0; int breaks = 0;
    var pa = new Vector3[2]; var ps = new Vector3[2]; var was = new bool[2]; var wasL = new bool[2];
    for (float t = 0; t < dur; t += dt) {
        float tg = target(t), acc = tg > speed ? 6 : 9; speed = Mathf.MoveTowards(speed, tg, acc * dt); head += turn(t) * MathF.PI / 180 * dt;
        pos += Rot(new Vector3(0, 0, speed), head) * dt; g.Step(speed, dt);
        for (int s = 0; s < 2; s++) {
            var a = At(0, N[0], 0, s) * g.Idle + At(N[0] + 1, N[1], g.Phase, s) * g.Walk + At(N[0] + N[1] + 2, N[2], g.RunPhase, s) * g.Run;
            var w = pos + Rot(a, head); bool p = g.Planted(s); var r = locks[s].Solve(w, p, 0.112f, dt);
            pullMax = MathF.Max(pullMax, (r - w).magnitude);
            if (p && was[s] && t > dt) { raw += Flat(w - pa[s]); float d = Flat(r - ps[s]); fixd += d; if (locks[s].Locked && wasL[s]) worst = MathF.Max(worst, d); planted += dt; }
            if (t > dt) jump = MathF.Max(jump, ((r - ps[s]) - (w - pa[s])).magnitude);
            if (p && wasL[s] && !locks[s].Locked) breaks++;
            pa[s] = w; ps[s] = r; was[s] = p; wasL[s] = locks[s].Locked;
        }
    }
    Console.WriteLine($"{name,-22} glissement brut {raw / planted * 100,6:0.0} cm/s  corrigé {fixd / planted * 100,5:0.0} cm/s  pire image {worst * 1000:0.00} mm  correction max {pullMax * 100:0.0} cm  saut max/image {jump * 100:0.0} cm  appuis lâchés {breaks}");
}
float Flat(Vector3 v) => MathF.Sqrt(v.x * v.x + v.z * v.z);
foreach (var dt in new[] { 1 / 60f, 1 / 30f }) {
    Console.WriteLine($"--- {1 / dt:0} images/s");
    Trial("marche", t => 1.55f, t => 0, 12, dt);
    Trial("demi-pas", t => .9f, t => 0, 12, dt);
    Trial("trot", t => 3.2f, t => 0, 12, dt);
    Trial("course", t => 4.5f, t => 0, 12, dt);
    Trial("marche en tournant", t => 1.55f, t => 90, 12, dt);
    Trial("course en tournant", t => 4.5f, t => 120, 12, dt);
    Trial("départs et arrêts", t => t % 3 < 1.8f ? (t % 6 < 3 ? 1.55f : 4.5f) : 0, t => 40 * MathF.Sin(t), 24, dt);
}
