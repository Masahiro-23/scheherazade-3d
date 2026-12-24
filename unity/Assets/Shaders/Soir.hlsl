#ifndef SCHEHERAZADE_SOIR
#define SCHEHERAZADE_SOIR
// Lumière du soir partagée par le décor et les personnages. Les valeurs globales sont posées par Ambiance.cs.
TEXTURE2D(_Sondes); SAMPLER(sampler_Sondes);
float4 _SondesZone;      // x, z du coin, puis 1/largeur, 1/profondeur
half4 _BrumeCouleur;     // rgb ; a = 1 si la scène est celle du soir
float4 _RefletCentre;    // point d'où le panorama a été pris

// Lumière reçue à cet endroit de la rue, mesurée à hauteur de buste
half3 Sonde (float3 w)
{
    half3 s = SAMPLE_TEXTURE2D_LOD(_Sondes, sampler_Sondes, saturate((w.xz - _SondesZone.xy) * _SondesZone.zw), 0).rgb; return s * s * 4;
}

half3 Brume (half3 c, float3 w)
{
    float d = max(distance(w, _WorldSpaceCameraPos) - 14, 0); return lerp(_BrumeCouleur.rgb, c, exp(-d / 170));
}

// Panorama équirectangulaire, corrigé pour les façades : le reflet reste accroché aux bonnes enseignes quand on marche
float2 Panorama (float3 w, float3 r)
{
    float3 lo = float3(-7.2, -1, -42), hi = float3(7.2, 14, 60), k = (r > 0 ? hi - w : lo - w) / (abs(r) < 1e-4 ? 1e-4 : r);
    float3 d = normalize(w + r * min(k.x, min(k.y, k.z)) - _RefletCentre.xyz);
    return float2(atan2(d.x, d.z) * 0.1591549 + 0.5, asin(clamp(d.y, -1, 1)) * 0.3183099 + 0.5);
}
#endif
