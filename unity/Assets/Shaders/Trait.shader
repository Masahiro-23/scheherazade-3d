// Trait à l'encre sur les arêtes du décor : plein écran, à partir de la profondeur seule.
Shader "Hidden/Scheherazade/Trait"
{
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" } ZWrite Off ZTest Always Cull Off
        Pass
        {
            Name "Trait"
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.core/Runtime/Utilities/Blit.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/DeclareDepthTexture.hlsl"
            float Inv (float2 uv) { return 1 / LinearEyeDepth(SampleSceneDepth(uv), _ZBufferParams); }
            half4 frag (Varyings i) : SV_Target
            {
                float2 uv = i.texcoord, s = max(_ScreenParams.y / 1080, 1) / _ScreenParams.xy; half4 c = SAMPLE_TEXTURE2D_X(_BlitTexture, sampler_LinearClamp, uv);
                // 1/profondeur est plate sur un plan : sa courbure ne réagit qu'aux arêtes et aux bords
                float m = Inv(uv), z = 1 / m, a = abs(Inv(uv + float2(s.x, 0)) + Inv(uv - float2(s.x, 0)) - 2 * m), b = abs(Inv(uv + float2(0, s.y)) + Inv(uv - float2(0, s.y)) - 2 * m);
                half ink = saturate((max(a, b) * z - 0.02) / 0.07) * exp(-z / 45); c.rgb *= 1 - 0.72 * ink; return c;
            }
            ENDHLSL
        }
    }
}
