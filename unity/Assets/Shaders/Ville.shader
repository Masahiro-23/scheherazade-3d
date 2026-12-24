// Décor de Tokyo : peinture x lumière du soir calculée à l'avance (couleurs de sommets), vitres et enseignes allumées,
// route mouillée et flaques qui reflètent un panorama du carrefour. Une seule lecture de texture pour la plupart des surfaces.
Shader "Scheherazade/Ville"
{
    Properties
    {
        _BaseMap ("Peinture (alpha = ce qui éclaire)", 2D) = "white" {}
        _BaseColor ("Couleur", Color) = (1,1,1,1)
        _Ambient ("Lumière du ciel", Color) = (0.2,0.21,0.25,1)
        _LightGain ("Force des lampes", Float) = 0.8
        _EmitGain ("Force des vitres", Float) = 0
        _Reflet ("Panorama du carrefour", 2D) = "black" {}
        _Wet ("Reflet", Range(0,1)) = 0
        _Blur ("Flou du reflet", Range(0,6)) = 0
        _Mobile ("Objet qui bouge", Float) = 0
        _Fondu ("Bord fondu (flaques)", Float) = 0
        [HideInInspector] _Source ("", Float) = 1
        [HideInInspector] _Dest ("", Float) = 0
        [HideInInspector] _Profondeur ("", Float) = 1
        _Cutoff ("Cutoff", Float) = 0.5
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline"="UniversalPipeline" "Queue"="Geometry" }
        HLSLINCLUDE
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
        CBUFFER_START(UnityPerMaterial)
            float4 _BaseMap_ST; half4 _BaseColor; half4 _Ambient; half _LightGain, _EmitGain, _Wet, _Blur, _Mobile, _Fondu, _Cutoff;
        CBUFFER_END
        ENDHLSL

        Pass
        {
            Name "Ville" Tags { "LightMode"="UniversalForward" } Cull Back Blend [_Source] [_Dest] ZWrite [_Profondeur]
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
            #pragma multi_compile_fragment _ _SHADOWS_SOFT
            #pragma multi_compile_local_fragment _ _REFLET
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
            #include "Soir.hlsl"
            TEXTURE2D(_BaseMap); SAMPLER(sampler_BaseMap); TEXTURE2D(_Reflet); SAMPLER(sampler_Reflet);
            struct A { float4 p : POSITION; float3 n : NORMAL; half4 c : COLOR; float2 uv : TEXCOORD0; float2 g : TEXCOORD1; };
            struct V { float4 p : SV_POSITION; float3 w : TEXCOORD0; half3 light : TEXCOORD1; float3 uvg : TEXCOORD2; half3 n : TEXCOORD3; };
            V vert (A i)
            {
                V o; o.w = TransformObjectToWorld(i.p.xyz); o.p = TransformWorldToHClip(o.w); o.n = TransformObjectToWorldNormal(i.n);
                half3 baked = i.c.rgb * i.c.rgb * 4, probe = Sonde(o.w) * (0.75 + 0.35 * o.n.y);
                o.light = lerp(baked, probe, _Mobile) * _LightGain + _Ambient.rgb; o.uvg = float3(TRANSFORM_TEX(i.uv, _BaseMap), i.g.x); return o;
            }
            half4 frag (V i) : SV_Target
            {
                half4 t = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, i.uvg.xy) * half4(_BaseColor.rgb, 1);
                half shade = lerp(0.3, 1, MainLightRealtimeShadow(TransformWorldToShadowCoord(i.w)));
                half3 c = t.rgb * i.light * shade;
                #ifdef _REFLET
                half3 view = normalize(i.w - _WorldSpaceCameraPos), r = reflect(view, half3(0, 1, 0));
                float2 uv = Panorama(i.w, r);
                half fresnel = 0.03 + 0.97 * pow(saturate(1 + view.y), 5);
                half3 mirror = SAMPLE_TEXTURE2D_GRAD(_Reflet, sampler_Reflet, uv, ddx(i.w.xz) * exp2(_Blur) * 0.01, ddy(i.w.xz) * exp2(_Blur) * 0.01).rgb;
                if (_Blur > 0) mirror = (SAMPLE_TEXTURE2D_LOD(_Reflet, sampler_Reflet, uv, _Blur).rgb + SAMPLE_TEXTURE2D_LOD(_Reflet, sampler_Reflet, uv + float2(0, 0.03), _Blur).rgb) * 0.5;
                c = lerp(c, mirror, saturate(_Wet * (fresnel * 1.6 + 0.12)) * lerp(0.75, 1, t.g));
                #endif
                // une lumière perce mieux la brume qu'un mur : la tour reste vive au loin
                half3 glow = t.rgb * t.a * i.uvg.z * _EmitGain * exp(-max(distance(i.w, _WorldSpaceCameraPos) - 14, 0) / 420);
                return half4(lerp(Brume(c, i.w), c, saturate(t.a * i.uvg.z) * 0.6) + glow, lerp(1, smoothstep(0, 1, i.uvg.x), _Fondu));
            }
            ENDHLSL
        }
        Pass
        {
            Name "ShadowCaster" Tags { "LightMode"="ShadowCaster" } ZWrite On ZTest LEqual ColorMask 0
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Shadows.hlsl"
            float3 _LightDirection;
            struct A { float4 p : POSITION; float3 n : NORMAL; };
            float4 vert (A i) : SV_POSITION { return ApplyShadowClamping(TransformWorldToHClip(ApplyShadowBias(TransformObjectToWorld(i.p.xyz), TransformObjectToWorldNormal(i.n), _LightDirection))); }
            half4 frag () : SV_Target { return 0; }
            ENDHLSL
        }
        Pass
        {
            Name "DepthOnly" Tags { "LightMode"="DepthOnly" } ZWrite On ColorMask R
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            float4 vert (float4 p : POSITION) : SV_POSITION { return TransformObjectToHClip(p.xyz); }
            half4 frag () : SV_Target { return 0; }
            ENDHLSL
        }
    }
}
