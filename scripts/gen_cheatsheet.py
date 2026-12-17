# One-time offline script: condenses the male pelvis pathology notes into a simplified cheat sheet.
# Output: /app/frontend/src/data/cheatsheets.json  {"male": [{group, name, findings, clue, pearl}]}
import asyncio, json, os, re
from dotenv import load_dotenv
from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone
load_dotenv('/app/backend/.env')

SKIP = {'Anatomy and Physiology of the Male Pelvis', 'Vascular Anatomy of the Male Pelvis', 'Sonography of the Scrotum',
        'Anatomy and Physiology of the Penis', 'Sonography of the Penis', 'Prostate and Seminal Vesicles',
        'Sonography of the Prostate Gland and Seminal Vesicles', 'Prostate-Specific Antigen', 'Scrotal Pearls'}
SYS = ("You are a sonography instructor making a one-page simplified study sheet for students. From the notes provided, "
       "list every male pelvis PATHOLOGY (split combined sections into separate entries when they cover distinct diseases, e.g. "
       "each germ cell tumor type, hydrocele vs. hematocele). Use only facts supported by the notes. Each field must be short, "
       "plain words, no full sentences needed: findings <= 18 words (key sonographic appearance), clue <= 14 words (patient / clinical "
       "presentation or labs), pearl <= 12 words (memorable must-know fact, e.g. side, zone, emergency). Group each into exactly one of: "
       "\"Scrotum & testes\", \"Testicular tumors\", \"Penis\", \"Prostate & seminal vesicles\". "
       "Return ONLY JSON: {\"items\": [{\"group\", \"name\", \"findings\", \"clue\", \"pearl\"}]} in a sensible study order.")

async def main():
    notes = json.load(open('/app/frontend/src/data/detailedNotes.json'))['male']
    text = "\n\n".join(f"## {t}\n" + "\n".join(f"- {p}" for p in pts) for t, pts in notes.items() if t not in SKIP)
    chat = LlmChat(api_key=os.environ['EMERGENT_LLM_KEY'], session_id='cheat-male', system_message=SYS).with_model('openai', 'gpt-5.4')
    txt = ''
    async for ev in chat.stream_message(UserMessage(text=text)):
        if isinstance(ev, TextDelta): txt += ev.content
        elif isinstance(ev, StreamDone): break
    items = json.loads(re.search(r'\{.*\}', txt, re.S).group(0))['items']
    json.dump({'male': items}, open('/app/frontend/src/data/cheatsheets.json', 'w'), ensure_ascii=False, indent=1)
    print(len(items), sorted({i['group'] for i in items}))

asyncio.run(main())
