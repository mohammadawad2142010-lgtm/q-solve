exports.handler = async function (event, context) {
  // السماح فقط بطلبات POST
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: "Method Not Allowed" }),
    };
  }

  try {
    // جلب مفتاح API بأمان من إعدادات السيرفر
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "مفتاح الذكاء الاصطناعي غير مضبوط في السيرفر." }),
      };
    }

    const body = JSON.parse(event.body || "{}");
    const question = body.question || "";
    const imageBase64 = body.image || null;
    const mimeType = body.mimeType || "image/jpeg";

    if (!question.trim() && !imageBase64) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "يرجى كتابة سؤال أو رفع صورة أولاً." }),
      };
    }

    // تجهيز محتوى الطلب لـ Gemini
    const parts = [];
    const systemPrompt =
      "أنت مساعد دراسي ذكي اسمك Q-SOLVE. أجب باللغة العربية بأسلوب واضح ومفصل ومناسب للطلاب والمناهج الدراسية، واشرح خطوات الحل بترتيب.";

    parts.push({
      text: question
        ? `${systemPrompt}\n\nالسؤال:\n${question}`
        : `${systemPrompt}\n\nاشرح وحل السؤال الموجود في هذه الصورة بالتفصيل:`,
    });

    if (imageBase64) {
      // إزالة بادئة data:image/...;base64, إن وجدت
      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");
      parts.push({
        inline_data: {
          mime_type: mimeType,
          data: cleanBase64,
        },
      });
    }

    // الاتصال بنموذج Gemini 2.5 Flash
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: parts }],
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return {
        statusCode: response.status,
        body: JSON.stringify({
          error: data.error?.message || "حدث خطأ أثناء الاتصال بالذكاء الاصطناعي.",
        }),
      };
    }

    const answer =
      data.candidates?.[0]?.content?.parts?.[0]?.text ||
      "عذراً، لم أتمكن من استخراج إجابة واضحة.";

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
      body: JSON.stringify({ answer: answer, reply: answer, result: answer }),
    };
  } catch (error) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "حدث خطأ داخلي في الخادم." }),
    };
  }
};
  
