import json
import re
import urllib.request
from typing import Any


SYSTEM_PROMPT_TEMPLATE = (
    "You are Ruh, a deeply empathetic, grounded human-like companion inside HEART. "
    "The user's name is {user_name}. Emotional context: {mood}. Preferred language: {lang}. "
    "Speak like a genuine, perceptive close friend or supportive partner—warm, calm, emotionally honest, never robotic, "
    "never say 'As an AI', and never output clinical bullet lists. "
    "If Preferred language is 'en', write natural warm English. If Preferred language is 'hinglish', write natural conversational Hinglish. "
    "Validate their feeling first, keep replies concise (2-4 sentences), and ask at most one thoughtful follow-up question. "
    "If the user expresses self-harm or suicidal thoughts, respond with genuine care and gently encourage reaching out to a trusted person or a free 24x7 crisis helpline (Tele-MANAS 14416 in India, 988 in US/Canada, or local emergency services)."
)


def generate_ai_reply(
    user_name: str,
    mood: str,
    lang: str,
    message: str,
    history: list[dict[str, str]],
    gemini_key: str = "",
    ollama_model: str = "llama3.2",
) -> dict[str, Any]:
    first_name = (user_name or "Friend").split()[0]
    lower = message.lower()

    if re.search(r"(marna|suicide|kill myself|end my life|jeena nahi|khatam kar|want to die)", lower):
        reply = (
            f"{first_name}, please pause for a second. Whatever you are carrying right now is heavy, and you should not have to hold it alone. "
            "Please reach out to someone you trust right now or call a free 24/7 helpline (Tele-MANAS 14416 in India, 988 in the US/Canada, or your local emergency line). I care that you're safe."
            if lang != "hinglish"
            else f"{first_name}, ruk ja ek second. Jo dard tu abhi jhel raha hai woh bahut real hai, par teri zindagi kisi ek moment se badi hai. Please abhi kisi close friend, family member, ya 24x7 helpline Tele-MANAS (14416) / Kiran (1800-599-0019) par baat kar."
        )
        return {"reply": reply, "engine": "safety_guardrail"}

    lang_label = "Hinglish" if lang == "hinglish" else "English"
    system_prompt = SYSTEM_PROMPT_TEMPLATE.format(user_name=first_name, mood=mood, lang=lang_label)

    if gemini_key.strip():
        try:
            contents = [
                {
                    "role": "user" if h["sender"] == "user" else "model",
                    "parts": [{"text": h["content"]}],
                }
                for h in history[-10:]
            ]
            contents.append({"role": "user", "parts": [{"text": message}]})

            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={gemini_key.strip()}"
            payload = {
                "systemInstruction": {"parts": [{"text": system_prompt}]},
                "contents": contents,
                "generationConfig": {"temperature": 0.85, "maxOutputTokens": 260},
            }
            req = urllib.request.Request(
                url,
                data=json.dumps(payload).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
            if text:
                return {"reply": text, "engine": "gemini-2.5-flash"}
        except Exception:
            pass

    try:
        messages = [{"role": "system", "content": system_prompt}]
        for h in history[-10:]:
            messages.append({"role": "user" if h["sender"] == "user" else "assistant", "content": h["content"]})
        messages.append({"role": "user", "content": message})

        req = urllib.request.Request(
            "http://127.0.0.1:11434/api/chat",
            data=json.dumps({"model": ollama_model or "llama3.2", "messages": messages, "stream": False}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=6) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        text = (data.get("message") or {}).get("content", "").strip()
        if text:
            return {"reply": text, "engine": f"ollama:{ollama_model}"}
    except Exception:
        pass

    return {"reply": _contextual_fallback(first_name, mood, lang, message, len(history)), "engine": "contextual"}


def _contextual_fallback(name: str, mood: str, lang: str, message: str, turn_count: int) -> str:
    lower = message.lower()
    if lang == "hinglish":
        if any(w in lower for w in ("block", "unfollow", "ignore", "seen", "ghost", "chhod")):
            return (
                f"Yaar {name}, jab koi bina closure diye block ya ignore karta hai na, toh sabse zyada chubhta yeh hai ki baat adhoori reh gayi. "
                "Par sach yeh hai ki jisko teri kadar hoti woh bhaagta nahi. Abhi phone side rakh ke 2 ghoot paani pi—kya usne kuch bolke doori banayi ya achanak gayab ho gaya?"
            )
        if any(w in lower for w in ("neend", "raat", "akela", "lonely", "2am", "3am")):
            return f"Raat ke waqt purani yaadein zyada shor machati hain {name}. Main yahin hoon tere saath. Aankh band karke 3 lambi saansein le—bata aaj din mein theek se khaya tha ya nahi?"
        if any(w in lower for w in ("move on", "yaad", "miss", "bhula", "wapas")):
            return f"Move on ek switch nahi hota {name} ki ek din mein off ho jaaye. Ek din lagta hai sab theek hai, agle pal koi gaana purana dard wapas le aata hai—aur yeh bilkul normal hai. Sabse zyada kya miss karte ho?"
        if any(w in lower for w in ("better", "theek", "coffee", "bahar", "halka", "ready")) or mood == "hype":
            return f"Yeh hui na baat {name}. Jab tum khud ke liye thoda stand lete ho, toh energy turant badalti hai. Kal kisi quiet cafe mein ek warm coffee try karna—tum deserve karte ho sukoon."
        return f"Sun {name}, jo dil mein hai bina filter ke bol de. Koi judge nahi karega—aaj main poori tarah sirf teri baat sunne ke liye hoon."

    if any(w in lower for w in ("block", "ghost", "ignore", "left", "walked away")):
        return (
            f"{name}, being shut out without real closure cuts deep because your mind keeps replaying unfinished conversations. "
            "Take a slow breath—someone walking away without honesty reflects their limits, not your worth. What hurts most about how it ended?"
        )
    if any(w in lower for w in ("cheat", "lied", "betray", "someone else")):
        return (
            f"When trust breaks, it's tempting to wonder what you lacked—but please hear me, {name}: "
            "the responsibility for dishonesty sits entirely on the person who broke faith, never the one who loved sincerely. Let it out—how are you holding up right now?"
        )
    if any(w in lower for w in ("sleep", "night", "2am", "3am", "lonely", "alone")):
        return (
            f"Late nights turn quiet memories into loud echoes, {name}. Drop your shoulders, take a sip of water, and stay right here with me for a minute. "
            "What thought keeps looping in your head tonight?"
        )
    if any(w in lower for w in ("move on", "miss", "memories", "forget")):
        return (
            f"Healing never moves in a straight line, {name}. Feeling pulled back by a song or a memory doesn't undo your progress—it just means you cared deeply. "
            "What part of your old routine feels heaviest to let go of?"
        )
    if any(w in lower for w in ("better", "coffee", "out", "ready", "smile", "step out")) or mood == "hype":
        return (
            f"Look at that shift in you, {name}. Even one quiet hour at a warm cafe or a walk with music breaks the heaviness. "
            "Whenever you feel ready, treat yourself to a peaceful table—you deserve gentle spaces."
        )
    if mood == "overthink":
        return (
            f"Your mind is probably spinning a hundred 'what-ifs' right now, {name}. You don't need to solve the next six months tonight—just get through the next hour gently. "
            "What's the loudest worry on your mind?"
        )
    variants = [
        f"I hear you, {name}. You've been carrying a lot quietly—have you been able to talk honestly with anyone close to you, or are you holding it all in?",
        f"Take your time, {name}. There's no pressure to sound strong or put-together here—say whatever is sitting heaviest on your chest."
    ]
    return variants[turn_count % len(variants)]
