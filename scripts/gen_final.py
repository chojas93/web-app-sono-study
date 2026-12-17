# One-time offline script: turns the three final-exam quiz .docx files (text extracted to /tmp/final/*.txt)
# into questions with an answer and a why-right / why-wrong explanation for every option.
# Output: /app/frontend/src/data/final.json  [{section, q, options[], answer, explanations[]}]
import asyncio, html, json, os, re
from dotenv import load_dotenv
from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone
load_dotenv('/app/backend/.env')

import sys
FILES = [('neck', 'Face and Neck'), ('gi', 'GI Tract and Abdominal Wall'), ('vasc', 'Abdominal Vasculature'), ('adrenal', 'Adrenal Glands')]
# `python gen_final.py adrenal` regenerates just that quiz and replaces its section in final.json
ONLY = sys.argv[1:]

def parse(path):
    qs = []
    for line in html.unescape(open(path).read()).splitlines():
        line = line.strip()
        if m := re.match(r'^(\d+)\.\s*(.+)', line):
            qs.append({'q': m.group(2).strip(), 'options': []})
        elif (m := re.match(r'^[A-F][.)]\s*(.+)', line)) and qs:
            qs[-1]['options'].append(m.group(1).strip())
    return qs

SYS = ("You are an expert sonography (RDMS) instructor. You receive numbered multiple-choice questions from a class quiz "
       "with no answer key. For each question determine the single best answer using standard references (Examination Review "
       "for Ultrasound, Hagen-Ansert, Kawamura). For EVERY option write one or two sentences (max 40 words): for the correct "
       "option explain why it is right; for each wrong option explain specifically why it is wrong. "
       "Return ONLY JSON: {\"items\": [{\"n\": <question number>, \"answer\": <0-based index>, \"explanations\": [str per option]}]}")

async def solve(section, qs):
    prompt = f"Quiz: {section}\n\n" + "\n\n".join(
        f"{i + 1}. {q['q']}\n" + "\n".join(f"{chr(65 + j)}. {o}" for j, o in enumerate(q['options'])) for i, q in enumerate(qs))
    for _ in range(3):
        try:
            chat = LlmChat(api_key=os.environ['EMERGENT_LLM_KEY'], session_id=f'final-{section}', system_message=SYS).with_model('openai', 'gpt-5.4')
            txt = ''
            async for ev in chat.stream_message(UserMessage(text=prompt)):
                if isinstance(ev, TextDelta): txt += ev.content
                elif isinstance(ev, StreamDone): break
            items = {it['n']: it for it in json.loads(re.search(r'\{.*\}', txt, re.S).group(0))['items']}
            out = []
            for i, q in enumerate(qs):
                it = items[i + 1]
                assert len(it['explanations']) == len(q['options']) and 0 <= it['answer'] < len(q['options'])
                out.append({'section': section, **q, 'answer': it['answer'], 'explanations': it['explanations']})
            return out
        except Exception as e:
            print('retry', section, e, flush=True)
    raise SystemExit(f'failed {section}')

async def main():
    parsed = [(sec, parse(f'/tmp/final/{f}.txt')) for f, sec in FILES if not ONLY or f in ONLY]
    for sec, qs in parsed:
        bad = [q for q in qs if len(q['options']) < 2]
        print(sec, len(qs), 'questions', 'bad', len(bad))
    outs = await asyncio.gather(*[solve(sec, qs) for sec, qs in parsed])
    new = [q for o in outs for q in o]
    for q in new:
        q['explanations'] = [re.sub(r'^(In)?[Cc]orrect[.:,!]?\s*[-–—]?\s*', '', e) for e in q['explanations']]
    keep = json.load(open('/app/frontend/src/data/final.json')) if ONLY else []
    done = {q['section'] for q in new}
    res = [q for q in keep if q['section'] not in done] + new
    json.dump(res, open('/app/frontend/src/data/final.json', 'w'), ensure_ascii=False, indent=0)
    print('total', len(res))

asyncio.run(main())
