// Rendu dessin animé : deux tons, ombres portées, contour à l'encre pour les personnages.
Shader "Scheherazade/Dessin"
{
    Properties
    {
        _BaseMap ("Peinture", 2D) = "white" {}
        _BaseColor ("Couleur", Color) = (1,1,1,1)
        _Shade ("Teinte de l'ombre", Color) = (0.60,0.50,0.64,1)
        _Glow ("Lueur propre", Range(0,1)) = 0
        _InkWidth ("Contour (m)", Range(0,0.02)) = 0
        _Cutoff ("Cutoff", Float) = 0.5
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline"="UniversalPipeline" "Queue"="Geometry" }
        HLSLINCLUDE
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
        CBUFFER_START(UnityPerMaterial)
            float4 _BaseMap_ST; half4 _BaseColor; half4 _Shade; half _Glow; float _InkWidth; half _Cutoff;
        CBUFFER_END
        ENDHLSL

        Pass
        {
            Name "Dessin" Tags { "LightMode"="UniversalForward" } Cull Off
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
            #pragma multi_compile_fragment _ _SHADOWS_SOFT
            #pragma multi_compile_fog
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
            #include "Soir.hlsl"
            TEXTURE2D(_BaseMap); SAMPLER(sampler_BaseMap);
            struct A { float4 p : POSITION; float3 n : NORMAL; float2 uv : TEXCOORD0; };
            struct V { float4 p : SV_POSITION; float3 w : TEXCOORD0; half3 n : TEXCOORD1; float2 uv : TEXCOORD2; half fog : TEXCOORD3; };
            V vert (A i)
            {
                V o; o.w = TransformObjectToWorld(i.p.xyz); o.p = TransformWorldToHClip(o.w); o.n = TransformObjectToWorldNormal(i.n);
                o.uv = TRANSFORM_TEX(i.uv, _BaseMap); o.fog = ComputeFogFactor(o.p.z); return o;
            }
            half4 frag (V i, bool front : SV_IsFrontFace) : SV_Target
            {
                half3 n = normalize(i.n); if (!front) n = -n;
                Light sun = GetMainLight(TransformWorldToShadowCoord(i.w));
                half lit = smoothstep(0.02, 0.16, dot(n, sun.direction)) * sun.shadowAttenuation;
                half3 paint = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, i.uv).rgb * _BaseColor.rgb;
                half sky = n.y * 0.5 + 0.5;                                  // les faces tournées vers le ciel restent plus claires à l'ombre
                half3 dark = paint * _Shade.rgb * lerp(0.82, 1.12, sky);
                half3 c = lerp(dark, paint * sun.color, lit);
                c = lerp(c, paint * 1.25, _Glow);
                if (_BrumeCouleur.a > 0)                                     // le soir : la lumière vient des enseignes et des lampes autour
                {
                    half3 around = Sonde(i.w); half key = smoothstep(-0.05, 0.12, dot(n, sun.direction)) * lerp(0.6, 1, sun.shadowAttenuation);
                    half rim = pow(1 - saturate(dot(n, normalize(_WorldSpaceCameraPos - i.w))), 4);
                    half3 warm = paint * (around * 0.9 + half3(0.42, 0.42, 0.46)); c = lerp(warm * _Shade.rgb, warm, key) + around * rim * 0.25;
                    return half4(Brume(c, i.w), 1);
                }
                return half4(MixFog(c, i.fog), 1);
            }
            ENDHLSL
        }
        Pass
        {
            Name "Encre" Tags { "LightMode"="SRPDefaultUnlit" } Cull Front
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fog
            struct A { float4 p : POSITION; float3 n : NORMAL; };
            struct V { float4 p : SV_POSITION; half fog : TEXCOORD0; };
            V vert (A i)
            {
                V o; float3 w = TransformObjectToWorld(i.p.xyz); float d = distance(w, _WorldSpaceCameraPos);
                w += TransformObjectToWorldNormal(i.n) * _InkWidth * clamp(d / 4, 0.4, 2.5);
                o.p = _InkWidth > 0 ? TransformWorldToHClip(w) : float4(0, 0, -10, 1); o.fog = ComputeFogFactor(o.p.z); return o;
            }
            half4 frag (V i) : SV_Target { return half4(MixFog(half3(0.10, 0.07, 0.08), i.fog), 1); }
            ENDHLSL
        }
        Pass
        {
            Name "ShadowCaster" Tags { "LightMode"="ShadowCaster" } ZWrite On ZTest LEqual ColorMask 0 Cull Off
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Shadows.hlsl"
            float3 _LightDirection;
            struct A { float4 p : POSITION; float3 n : NORMAL; };
            float4 vert (A i) : SV_POSITION
            {
                float4 c = TransformWorldToHClip(ApplyShadowBias(TransformObjectToWorld(i.p.xyz), TransformObjectToWorldNormal(i.n), _LightDirection));
                #if UNITY_REVERSED_Z
                c.z = min(c.z, UNITY_NEAR_CLIP_VALUE);
                #else
                c.z = max(c.z, UNITY_NEAR_CLIP_VALUE);
                #endif
                return c;
            }
            half4 frag () : SV_Target { return 0; }
            ENDHLSL
        }
        Pass
        {
            Name "DepthOnly" Tags { "LightMode"="DepthOnly" } ZWrite On ColorMask R Cull Off
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            float4 vert (float4 p : POSITION) : SV_POSITION { return TransformObjectToHClip(p.xyz); }
            half4 frag () : SV_Target { return 0; }
            ENDHLSL
        }
    }
}
