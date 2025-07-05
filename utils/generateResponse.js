const islamicResponses = {
  greetings: ["السلام عليكم ورحمة الله وبركاته", "السلام عليكم ورحمة الله", "أهلاً وسهلاً", "مرحباً بك", "بارك الله فيك"],

  // Serious religious topics that require scholarly guidance
  seriousReligiousTopics: [
    "fatwa",
    "haram",
    "halal",
    "divorce",
    "inheritance",
    "zakat calculation",
    "prayer ruling",
    "fasting ruling",
    "hajj ruling",
    "marriage contract",
    "islamic law",
    "sharia",
    "fiqh",
    "religious ruling",
    "islamic ruling",
    "permissible",
    "forbidden",
    "makrooh",
    "mustahab",
    "wajib",
    "fard",
    "nikah",
    "talaq",
    "iddah",
    "mahr",
    "wudu ruling",
    "ghusl ruling",
    "blood money",
    "qisas",
    "hudud",
    "ta'zir",
    "apostasy",
    "blasphemy",
  ],

  // General wisdom for any topic
  universalWisdom: [
    {
      arabic: "وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ",
      translation: "And whoever relies upon Allah - then He is sufficient for him",
      reference: "Quran 65:3",
    },
    {
      arabic: "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُو��ُ",
      translation: "Verily, in the remembrance of Allah do hearts find rest",
      reference: "Quran 13:28",
    },
    {
      arabic: "وَعَسَىٰ أَن تَكْرَهُوا شَيْئًا وَهُوَ خَيْرٌ لَّكُمْ",
      translation: "But perhaps you hate a thing and it is good for you",
      reference: "Quran 2:216",
    },
    {
      arabic: "وَمَا تَوْفِيقِي إِلَّا بِاللَّهِ",
      translation: "And my success is not but through Allah",
      reference: "Quran 11:88",
    },
    {
      arabic: "لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا",
      translation: "Allah does not burden a soul beyond that it can bear",
      reference: "Quran 2:286",
    },
  ],

  // Responses for different emotional states
  emotionalSupport: {
    sadness: [
      "I can hear the pain in your words, and I want you to know that what you're feeling is valid.",
      "It's okay to feel sad sometimes. Even the Prophet (peace be upon him) experienced grief.",
      "Your feelings matter, and Allah sees every tear you shed.",
    ],
    anxiety: [
      "Anxiety can feel overwhelming, but remember that Allah is always with you.",
      "Take it one breath at a time. Allah has carried you through difficulties before.",
      "Your worries are heard, and seeking peace is part of faith.",
    ],
    anger: [
      "I can sense your frustration. It's human to feel angry sometimes.",
      "The Prophet (peace be upon him) taught us that controlling anger is a sign of strength.",
      "Take a moment to breathe. Your feelings are valid, and we can work through this.",
    ],
    joy: [
      "I can feel the happiness in your message! Alhamdulillah for the good in your life.",
      "It's beautiful to see you in good spirits. May Allah continue to bless you.",
      "Your joy is contagious! Thank you for sharing this positive energy.",
    ],
    confusion: [
      "It's completely normal to feel confused sometimes. Life can be complex.",
      "Uncertainty is part of the human experience. You're not alone in feeling this way.",
      "When we're confused, sometimes the best step is to pause and reflect.",
    ],
  },

  // Topic-specific guidance (general, not religious rulings)
  topicGuidance: {
    relationships: [
      "Relationships require patience, understanding, and good communication.",
      "Every relationship has its challenges. Focus on being the best version of yourself.",
      "Healthy relationships are built on mutual respect and kindness.",
    ],
    work: [
      "Work can be challenging, but approaching it with integrity makes a difference.",
      "Your efforts matter, even when they're not immediately recognized.",
      "Finding purpose in your work, no matter what it is, can bring fulfillment.",
    ],
    family: [
      "Family relationships can be complex, but they're worth the effort.",
      "Sometimes the best thing we can do is focus on our own behavior and responses.",
      "Every family has its dynamics. Patience and understanding go a long way.",
    ],
    health: [
      "Taking care of your health is important - both physical and mental.",
      "It's okay to seek help when you need it. That's actually a sign of wisdom.",
      "Your wellbeing matters, and it's okay to prioritize it.",
    ],
    education: [
      "Learning is a lifelong journey, and every step counts.",
      "It's okay to struggle with studies sometimes. Growth often comes through challenges.",
      "Knowledge is valuable, but don't forget to be kind to yourself in the process.",
    ],
    future: [
      "The future can feel uncertain, but that's part of life's journey.",
      "Focus on what you can control today, and trust that things will unfold as they should.",
      "Your dreams and goals matter. Take them one step at a time.",
    ],
  },
}

const generateSpiritualResponse = async (userMessage, context = {}) => {
  try {
    const { mood, conversationHistory, userName, userGender } = context

    // Check if this is a serious religious question requiring scholarly guidance
    if (isSeriousReligiousQuestion(userMessage)) {
      return generateScholarlyGuidanceResponse(userMessage, userName, userGender)
    }

    // Detect topic and emotion for general guidance
    const topic = detectTopic(userMessage)
    const emotion = detectEmotion(userMessage)

    // Generate contextual response
    return generateContextualResponse(userMessage, topic, emotion, userName, userGender)
  } catch (error) {
    console.error("Error generating spiritual response:", error)
    return getFallbackResponse(context.userName)
  }
}

const isSeriousReligiousQuestion = (message) => {
  const lowerMessage = message.toLowerCase()

  // Check for serious religious keywords
  const hasSeriousKeywords = islamicResponses.seriousReligiousTopics.some((keyword) =>
    lowerMessage.includes(keyword.toLowerCase()),
  )

  // Check for question patterns about religious rulings
  const rulingPatterns = [
    "is it haram",
    "is it halal",
    "is this allowed",
    "is this forbidden",
    "what does islam say about",
    "islamic ruling on",
    "is it permissible",
    "can i do",
    "am i allowed to",
    "does islam allow",
    "islamic law about",
  ]

  const hasRulingPattern = rulingPatterns.some((pattern) => lowerMessage.includes(pattern))

  return hasSeriousKeywords || hasRulingPattern
}

const generateScholarlyGuidanceResponse = (message, userName, userGender) => {
  const greeting = islamicResponses.greetings[Math.floor(Math.random() * islamicResponses.greetings.length)]
  const brotherSister = userGender === "male" ? "أخي" : userGender === "female" ? "أختي" : "dear soul"

  let response = ""

  if (userName) {
    response = `${greeting}، ${userName}!\n\n`
  } else {
    response = `${greeting}!\n\n`
  }

  response += `I appreciate you bringing this important question to me, ${brotherSister}. `
  response += `However, this seems to be a matter that requires proper Islamic scholarship and detailed knowledge of fiqh.\n\n`

  response += `**Allah knows best** (الله أعلم), and I would strongly recommend consulting with:\n\n`
  response += `• A qualified Islamic scholar or imam\n`
  response += `• Your local mosque's religious authority\n`
  response += `• Reputable Islamic institutions or fatwa councils\n`
  response += `• Established Islamic knowledge websites with scholarly backing\n\n`

  // Add a relevant verse about seeking knowledge
  const knowledgeVerse = {
    arabic: "وَقُل رَّبِّ زِدْنِي عِلْمًا",
    translation: "And say: My Lord, increase me in knowledge",
    reference: "Quran 20:114",
  }

  response += `"${knowledgeVerse.arabic}"\n`
  response += `"${knowledgeVerse.translation}" (${knowledgeVerse.reference})\n\n`

  response += `Seeking proper knowledge from qualified sources is always the best approach for important religious matters. `
  response += `Is there anything else I can help you with today? 💚`

  return response
}

const generateContextualResponse = (message, topic, emotion, userName, userGender) => {
  const greeting = islamicResponses.greetings[Math.floor(Math.random() * islamicResponses.greetings.length)]
  const brotherSister = userGender === "male" ? "أخي" : userGender === "female" ? "أختي" : "dear soul"

  let response = ""

  // Personalized opening
  if (userName) {
    response = `${greeting}، ${userName}!\n\n`
    response += getEmotionalResponse(emotion, brotherSister) + "\n\n"
  } else {
    response = `${greeting}!\n\nI'm Vird, your Islamic companion. I'm here to listen and support you.\n\n`
  }

  // Add contextual guidance based on topic
  if (topic !== "general") {
    const guidance = islamicResponses.topicGuidance[topic]
    if (guidance) {
      const selectedGuidance = guidance[Math.floor(Math.random() * guidance.length)]
      response += `${selectedGuidance}\n\n`
    }
  }

  // Add universal Islamic wisdom
  const wisdom = islamicResponses.universalWisdom[Math.floor(Math.random() * islamicResponses.universalWisdom.length)]
  response += `"${wisdom.arabic}"\n`
  response += `"${wisdom.translation}" (${wisdom.reference})\n\n`

  // Add encouraging close based on the message content
  response += generateEncouragingClose(message, emotion, userName)

  return response
}

const getEmotionalResponse = (emotion, brotherSister) => {
  const responses = islamicResponses.emotionalSupport[emotion]
  if (responses) {
    return responses[Math.floor(Math.random() * responses.length)]
  }
  return `Thank you for sharing with me, ${brotherSister}. I'm here to listen and support you. 💚`
}

const generateEncouragingClose = (message, emotion, userName) => {
  const encouragements = [
    "Remember, every challenge is an opportunity for growth.",
    "You're stronger than you realize, and Allah is always with you.",
    "Take things one step at a time. You don't have to figure everything out today.",
    "Your feelings and experiences are valid. Thank you for trusting me with them.",
    "Whatever you're going through, know that this too shall pass.",
    "Focus on what you can control, and trust Allah with the rest.",
  ]

  const questions = [
    "How are you feeling about all of this?",
    "What would help you feel more at peace right now?",
    "Is there anything specific you'd like to talk about?",
    "How can I best support you today?",
    "What's been on your mind lately?",
    "Would you like to share more about what you're experiencing?",
  ]

  const encouragement = encouragements[Math.floor(Math.random() * encouragements.length)]
  const question = questions[Math.floor(Math.random() * questions.length)]

  return `${encouragement}\n\n${question} 💚`
}

const detectTopic = (message) => {
  const lowerMessage = message.toLowerCase()

  const topicKeywords = {
    relationships: [
      "relationship",
      "friend",
      "friendship",
      "love",
      "dating",
      "marriage",
      "spouse",
      "partner",
      "boyfriend",
      "girlfriend",
    ],
    family: [
      "family",
      "parents",
      "mother",
      "father",
      "mom",
      "dad",
      "siblings",
      "brother",
      "sister",
      "children",
      "kids",
    ],
    work: ["work", "job", "career", "boss", "colleague", "office", "business", "money", "salary", "employment"],
    health: [
      "sick",
      "illness",
      "disease",
      "pain",
      "doctor",
      "hospital",
      "medicine",
      "health",
      "mental health",
      "depression",
    ],
    education: ["school", "university", "study", "exam", "student", "teacher", "learning", "grade", "college"],
    future: ["future", "plan", "goal", "dream", "ambition", "hope", "tomorrow", "next year", "career path"],
  }

  for (const [topic, keywords] of Object.entries(topicKeywords)) {
    if (keywords.some((keyword) => lowerMessage.includes(keyword))) {
      return topic
    }
  }

  return "general"
}

const detectEmotion = (message) => {
  const lowerMessage = message.toLowerCase()

  const emotionKeywords = {
    sadness: ["sad", "depressed", "down", "upset", "crying", "hurt", "pain", "heartbroken", "lonely", "devastated"],
    anxiety: ["anxious", "worried", "stress", "fear", "scared", "nervous", "panic", "overwhelmed", "anxious"],
    anger: ["angry", "mad", "furious", "annoyed", "frustrated", "irritated", "rage", "pissed"],
    joy: ["happy", "joy", "excited", "blessed", "grateful", "thankful", "amazing", "wonderful", "great"],
    confusion: ["confused", "lost", "don't know", "unsure", "uncertain", "puzzled", "bewildered"],
  }

  for (const [emotion, keywords] of Object.entries(emotionKeywords)) {
    if (keywords.some((keyword) => lowerMessage.includes(keyword))) {
      return emotion
    }
  }

  return "neutral"
}

const getFallbackResponse = (userName) => {
  const greeting = islamicResponses.greetings[0]
  const wisdom = islamicResponses.universalWisdom[0]

  return `${greeting}${userName ? `, ${userName}` : ""}! 🌙

I'm here to listen and support you through whatever you're experiencing.

"${wisdom.arabic}"
"${wisdom.translation}" (${wisdom.reference})

Please feel free to share what's on your mind, and I'll do my best to help you. 💚`
}

module.exports = {
  generateSpiritualResponse,
  detectTopic,
  detectEmotion,
  isSeriousReligiousQuestion,
}
