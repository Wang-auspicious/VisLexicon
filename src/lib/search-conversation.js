// Presentation intent is independent of the subject and its eligibility rules.
const numerals='零一二三四五六七八九'
const number=s=>{
  if(!s)return 0
  if(/^\d+$/.test(s))return +s
  const en=['zero','one','two','three','four','five','six','seven','eight','nine','ten'].indexOf(s)
  if(en>=0)return en
  const [a,b]=s.replace('两','二').split('十')
  return b==null ? numerals.indexOf(a) : (a?numerals.indexOf(a):1)*10+numerals.indexOf(b)
}
const quantity=/(?:找|来|给|推荐|列|只留|留|换|挑|选|看|展示|返回|补|追加|新增|再加|增加|多加|添|还要|只要|我要|保留|前|限制|精简|缩减)(?:给我|我|出|下|到|成|为|上|一下|几个里面的)?\s*(\d{1,2}|[一两二三四五六七八九十]{1,3})\s*(?:个|条|款|套|项|家|张|种|例|组|份|站|(?=$))|\b(?:top|only|give me|show|list|return|another|add|more|just)\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b/giu
const more=/(?:再|还想|还要|多|另外|继续|接着)(?:给我|给|帮我|多|找|来|看|要|推荐|加|补|选|列|展示|出|提供|挑|一些|一点|几个|更多|别的|点|些){1,7}|扩(?:充|展|大)(?:一下|一点|下|些|点)?(?:搜索|结果|范围|候选)?|(?:增加|加多|追加|补充|新增|再加|加上|加|添)(?:点|些|一些|几个|一点|一下|结果|候选|数量)?|更多(?:的|类似的|选择|结果|建议)?|还有吗|还有没(?:有)?|不够(?:多)?|\b(?:more(?: like (?:these|this))?|another|expand|broaden|additional)\b/iu
const replace=/(?:换|另来|重新来|再来)(?:一批|一组|几个|一波|些别的|一套)|不要重复|不一样的|没看过的|别的推荐|不同的(?:选择)?$|\b(?:different|others|alternatives|another batch|no repeats)\b/iu
const punctuation=/[\s,，。!?？！;；、.]+/gu
export function searchSubject(text) {
  // Counts describe delivery, never relevance. Preserve quantities inside
  // the object ("3 columns", "6-digit code", "five photos", etc.).
  const stripped=text.replace(quantity,(s,zh,en,at,whole)=>{
    if(zh && /^(?:图片|照片|阶段|节点|步骤|文字|相片|页面|列|行|年|分钟|元素|选项|状态|按钮|输入框|文件|颜色)/.test(whole.slice(at+s.length)) && at>2)return s
    return ' '
  }).replace(/^(?:\s*(?:请|帮忙|麻烦|帮我|给我|能不能|我想|要|想要|需要|推荐|挑选|来点|发点|选出|找一下|几个|一些|几套|一款|一个|一份|一组|那种|下|看下|多少|哪种|给|来|搜一下|找)\s*)+/u,'').trim()
  return stripped||text
}

function edit(text) {
  const remove=replace.test(text)
  const add=more.test(text)
  const count=[...text.matchAll(quantity)].at(-1)
  const n=Math.min(60,number(count?.[1]||count?.[2]))
  // An expansion verb before a concrete object can be the requested action
  // itself, for example an accordion that expands a description.
  const rest=text.replace(quantity,' ').replace(replace,' ').replace(more,' ')
    .replace(/(?:多给我|给我|只给我|只|给点|麻烦|请|帮我|可以|能不能|那就|只要|只留|最好|类似的|相关的|同类的|别的|一些|一点|一点儿|几个|多点|候选|结果|选择|方案|一下|看看|来点|就行|只看|展示|数量|推荐|多来|还有|再|还|吧|呢|吗|啊|点|些|\b(?:please|me|give|show|results?|like|this|these|examples?|some|options?|the|same|of)\b)/giu,'')
    .replace(punctuation,'').replace(/^(?:\d+|[一两二三四五六七八九十]+)(?:个|款|种|条|项|例|组|套|张|份)?$/u,'')
  const delta=text.match(/(?:再|增加|追加|另|多|补|加|添|more|another|add)[^,，;；]{0,9}?(\d{1,2}|[一两二三四五六七八九十]{1,3})\s*(?:个|条|款|项|组|套|例|张|份)?(?=$|[,，。. ]|类似|不同|备选|结果|选择|其他)/iu)
    || text.match(/(?:^|\s)(\d{1,2})\s+more\b/i)
  return {n,action:remove?'replace':add||delta?'add':n?'limit':'',delta:delta?number(delta[1]):0,rest}
}

export function conversation(input,previous) {
  const text=String(input||'').normalize('NFKC').trim()
  const prev=previous?.contextQuery
  const chunks=text.split(/[,;。!！?？\n]/u).map(s=>s.trim()).filter(Boolean)
  const last=chunks.at(-1)||text
  const command=edit(last)
  const whole=edit(text)
  // All clauses may be edits. Remove them from right to left until
  // the first substantive noun phrase, then inherit only if none remains.
  const subjects=chunks.slice()
  while(subjects.length){
    const part=edit(subjects.at(-1))
    if(!part.action||part.rest)break
    subjects.pop()
  }
  const edits=subjects.length<chunks.length
  const attached=Boolean(subjects.length && edits)
  const continuation=Boolean(prev && !subjects.length && edits)
  let subject=continuation?prev:attached?subjects.join('，'):text
  let action=attached || continuation ? command.action : ''
  if(!action && prev && text.startsWith(prev) && text.length>prev.length){
    const tail=edit(text.slice(prev.length))
    if(tail.action && !tail.rest){action=tail.action;subject=prev}
  }
  if(!action && !prev && whole.action==='add' && whole.rest && /(?:扩充一下|多给点|多来几个|再给一些|show more)$/i.test(text)) {
    action='add';subject=text.replace(/(?:扩充一下|多给点|多来几个|再给一些|show more)$/i,'').trim()
  }
  let desired=action==='limit'?command.n:whole.n
  const same=prev && prev.normalize('NFKC')===subject.normalize('NFKC')
  const shown=same?(previous.shown||0):0
  if(action==='add')desired=Math.min(120,Math.max(shown,edit(subject).n)+(command.delta||command.n||6))
  if(action==='replace')desired=command.n||Math.max(3,Math.min(12,shown||6))
  if(prev && !action && !same && !text.startsWith(prev) &&
    /^(?:再筛|只看|只保留|只要|从中|这里面|在这些|排除|不要|别给|最好|要能|必须|带有|只留|再加上|还要|加上|偏向|其中|限制在|支持|改用|\bonly\b|\bwithout\b|\bwith\b)/i.test(text) &&
    !/改成|换成|换为|而是|instead/i.test(text)){
    subject=prev+'，'+text
    action='narrow'
  }
  return {subject,action,same,shown,desired:desired||null,expand:action==='add'||action==='replace'}
}

export function requestedCount(query) {
  return conversation(query).desired
}
