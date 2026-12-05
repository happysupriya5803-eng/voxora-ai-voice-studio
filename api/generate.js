
module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      error: "Method not allowed. Please use POST."
    });
  }

  try {
    const apiKey = process.env.ELEVENLABS_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "ElevenLabs API key is not configured in Vercel."
      });
    }

    const {
      text,
      voiceType = "female",
      mood = "neutral",
      speed = 1
    } = req.body || {};

    if (typeof text !== "string" || !text.trim()) {
      return res.status(400).json({
        error: "Please enter some text."
      });
    }

    if (text.length > 5000) {
      return res.status(400).json({
        error: "Text must be 5,000 characters or fewer."
      });
    }

    const voiceEnvironmentVariables = {
      female: "ELEVENLABS_VOICE_FEMALE",
      male: "ELEVENLABS_VOICE_MALE",
      kids: "ELEVENLABS_VOICE_KIDS",
      emotional: "ELEVENLABS_VOICE_EMOTIONAL"
    };

    const voiceVariable = voiceEnvironmentVariables[voiceType];

    if (!voiceVariable) {
      return res.status(400).json({
        error: "Please select a valid voice."
      });
    }

    const voiceId = process.env[voiceVariable];

    if (!voiceId) {
      return res.status(500).json({
        error: "The selected voice ID is missing from Vercel environment variables."
      });
    }

    const moodSettings = {
      neutral: { stability: 0.48, style: 0.15 },
      emotional: { stability: 0.30, style: 0.65 },
      calm: { stability: 0.70, style: 0.20 },
      happy: { stability: 0.35, style: 0.55 },
      suspense: { stability: 0.38, style: 0.50 }
    };

    const selectedMood = moodSettings[mood] || moodSettings.neutral;

    const requestedSpeed = Number(speed);
    const safeSpeed = Number.isFinite(requestedSpeed)
      ? Math.min(1.2, Math.max(0.7, requestedSpeed))
      : 1;

    const modelId =
      process.env.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2";

    const elevenLabsResponse = await fetch(
      "https://api.elevenlabs.io/v1/text-to-speech/" +
      encodeURIComponent(voiceId) +
      "?output_format=mp3_44100_128",
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          "Accept": "audio/mpeg"
        },
        body: JSON.stringify({
          text: text.trim(),
          model_id: modelId,
          voice_settings: {
            stability: selectedMood.stability,
            similarity_boost: 0.80,
            style: selectedMood.style,
            use_speaker_boost: true,
            speed: safeSpeed
          }
        })
      }
    );

    if (!elevenLabsResponse.ok) {
      const providerError = await elevenLabsResponse.text();

      console.error("ElevenLabs API error:", providerError);

      return res.status(elevenLabsResponse.status).json({
        error: "ElevenLabs could not generate this audio. Check your voice ID, API access and account credits."
      });
    }

    const audioBuffer = Buffer.from(
      await elevenLabsResponse.arrayBuffer()
    );

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="voxora-hindi-voice.mp3"'
    );
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Length", audioBuffer.length);

    return res.status(200).send(audioBuffer);

  } catch (error) {
    console.error("Voxora backend error:", error);

    return res.status(500).json({
      error: "Something went wrong while generating audio. Please try again."
    });
  }
};
