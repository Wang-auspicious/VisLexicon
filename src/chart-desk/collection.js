export const collection = [
{
  "slug": "supply-mosaic",
  "topic": "parts",
  "style": "report",
  "name": "用行高和色块宽度同时比较规模与占比",
  "en": "Two dimensions of supply risk",
  "title": "没有备选供应商的采购额，近半在传动件",
  "sub": "各类零部件的采购额及供应结构，按采购额从高到低排列",
  "why": "最大的品类未必最脆弱。先看行高，再沿深蓝区比较集中程度。",
  "tags": "变高条形图 矩形树图 马赛克 百分比 堆叠 面积图 行业分析 供应链 Marimekko Mekko",
  "note": "金额单位为万元。备选来源指已完成验证、尚未发生交易的供应商。",
  "method": "输入一行对应一个品类，依次给出名称、采购总额、独家且无备选的百分数、独家有备选的百分数。第三段取余数。每行占用 450×本行金额÷全部金额 像素，所有行左边共用一条零线。横向 528 像素恒为 100%。右列再把独家无备选的占比还原为金额，首行着深蓝；金额右对齐，不塞进窄色段。横向行缝只画细白线，不能拿固定间隙挤掉小类别的面积。",
  "check": "输入金额须大于零，两项百分数之和不得超过 100。按金额降序后，逐类比较金额乘首段比例，依其最大值占首段合计的比例重写标题和高亮位置。单行低于 22 像素时把标注移到外侧并加引线，不得擅自抬高该行。",
  "data": [
    [
      "传动件",
      720,
      36,
      31
    ],
    [
      "电机",
      530,
      12,
      18
    ],
    [
      "机壳",
      380,
      8,
      16
    ],
    [
      "传感器",
      315,
      32,
      28
    ],
    [
      "线束",
      270,
      6,
      34
    ],
    [
      "控制板",
      230,
      21,
      25
    ],
    [
      "紧固件",
      155,
      4,
      20
    ],
    [
      "包装",
      130,
      3,
      15
    ]
  ],
  draw: ({t,r,l,A,sum,paper,ink,muted,rule},d)=>{
   const total=sum(d.map(v=>v[1])),risk=d.map(v=>v[1]*v[2]/100)
   const sw=[A[0],A[1],'#e1e5e7']
   ;['单一来源，无备选','单一来源，有备选','多来源'].forEach((v,i)=>{
     const x=240+i*195
     r(x,139,15,15,sw[i]); t(x+23,153,v,17)
   })
   t(50,203,'零部件',16,muted); t(208,203,'采购额',16,muted,'e')
   t(945,203,'无备选金额',16,muted,'e')
   ;[0,25,50,75,100].forEach(v=>t(240+v*5.28,203,v+'%',16,muted,'m'))
   let y=217
   d.forEach(([key,val,a,b],i)=>{
     const h=450*val/total,big=risk[i]===Math.max(...risk)
     let x=240
     l(50,y,945,y,rule,.8)
     t(50,y+h/2+6,key,17,ink,'s',big?700:400);t(208,y+h/2+6,val,18,muted,'e')
     ;[a,b,100-a-b].forEach((v,j)=>{
       const w=v*5.28
       r(x,y,w,h,sw[j],paper,1)
       if(w>=43 && h>=26)t(x+w/2,y+h/2+6,v+'%',17,j===2?ink:paper,'m',600)
       x+=w
     })
     t(945,y+h/2+7,risk[i].toFixed(1),big?25:19,big?A[0]:ink,'e',big?700:400)
     y+=h
   })
   l(50,y,945,y,ink)
   t(50,699,'合计',18,ink,'s',700);t(208,699,total,18,ink,'e',700)
   t(945,699,sum(risk).toFixed(1),19,A[0],'e',700)
 }
},
{
  "slug": "iceberg",
  "topic": "parts",
  "style": "news",
  "name": "在三角形水线两侧分摊成本",
  "en": "Cost iceberg by area",
  "title": "买下设备只占五年成本的四分之一",
  "sub": "示例工厂五年总成本构成，单位为万元。每块的面积对应一笔开支。",
  "why": "按面积确定水线高度，再把一次性投入和持续开支分开，读者能看见隐藏的大头。",
  "tags": "冰山图 三角树图 成本 可见 隐性费用 面积分割 财经 图解 iceberg treemap",
  "note": "假设采购时一次性支付，运行开支累计五年。未做折现。",
  "method": "输入两组费用明细，每项为名称与金额。共用等腰三角形顶点，三角形内任意高度的横截宽度与高度成正比。分界线离顶点的距离必须等于总高乘上第一组占比的平方根。每层沿上、下底的相同比例分割，再连成梯形或三角形。上层用暖灰，下层用蓝绿，层间用横穿版面的虚线标注。每块沿面积中线附近标名称及金额。",
  "check": "样例上层 60、下层 180，分界在高度一半。改数后两层面积比要等于两组金额比，绝不能直接按金额比切高度。切片过窄时引到外侧，禁止压缩字体或改写金额。按实际占比重写主标题。",
  "data": [
    [
      [
        "安装",
        18
      ],
      [
        "购置",
        42
      ]
    ],
    [
      [
        "电力",
        54
      ],
      [
        "保养",
        36
      ],
      [
        "耗材",
        60
      ],
      [
        "停机",
        30
      ]
    ]
  ],
  draw: ({t,l,poly,ink,paper,muted,sum},d)=>{
   const totals=d.map(a=>sum(a.map(v=>v[1]))),cut=Math.sqrt(totals[0]/sum(totals))
   const y=u=>147+519*u,x=(u,s)=>500+810*u*(s-.5)
   const palette=[['#b8b5ae','#dbd7cf'],['#74c4cd','#328f9e','#006a86','#1f5064']]
   d.forEach((row,j)=>{
     let start=0
     const top=j?cut:0,bottom=j?1:cut
     row.forEach(([name,val],i)=>{
       const end=start+val/totals[j],q=top+(bottom-top)*(j?.53:.72)
       poly([[x(top,start),y(top)],[x(top,end),y(top)],[x(bottom,end),y(bottom)],[x(bottom,start),y(bottom)]],palette[j][i],paper,2)
       const cx=x(q,(start+end)/2),fg=!j||!i?ink:paper
       t(cx,y(q)-5,name,18,fg,'m',500);t(cx,y(q)+24,val,26,fg,'m',700)
       start=end
     })
   })
   l(50,y(cut),950,y(cut),ink,1.4,'4 5')
   t(52,y(cut)-57,'一次性投入',19,muted)
   t(52,y(cut)-18,totals[0]+' 万',31,ink,'s',700,'serif')
   t(52,y(cut)+32,'运行开支',19,muted)
   t(52,y(cut)+71,totals[1]+' 万',31,'#006a86','s',700,'serif')
   t(948,y(cut)-13,'购置与运行的分界',16,muted,'e')
 }
},
{
  "slug": "orchard-river",
  "topic": "story",
  "style": "field",
  "name": "让年份沿着一条弯曲的果园小径展开",
  "en": "A winding orchard chronology",
  "title": "三十年，果园从山脚长到河湾",
  "sub": "沿浅灰路径从左上方读起。一个圆代表一座果园，面积代表当年新增种植面积。",
  "why": "用蛇形路径容纳三十个年份，小圆成簇、大圆外扩，把扩种最密集的年份自然凸显出来。",
  "tags": "时间轴 路径曲线 编年 增长 弯曲时间线 气泡 河流图 圆面积 新闻 图解",
  "h": 1000,
  "note": "每年按登记日期排序。同年果园沿路径法线错开，大小按面积开平方。",
  "method": "将三十个年份分成 3 排去回去。上、下排从左向右，中排从右向左。每次折返用半圆连接，不回到左边重开一行。每个数组是一年，每个数字是一座果园的公顷数。先铺路径，再沿路径每隔 75 像素放一组气泡，圆面积与公顷数成正比。两侧错开的气泡由细线连回年份，年份只写转折处和起止。右下角另排面积图例。",
  "check": "无论气泡多少都要保留无新增年份。不能按半径直接映射面积。2001 年起连续 30 个年份，末组大圆为 64 公顷。更换起年、数据时先重新标折返年份，单组超过三项改成分列，不能让圆相互覆盖。",
  "data": {
    "start": 2001,
    "blocks": [
      [
        2
      ],
      [
        4,
        1
      ],
      [
        1,
        2
      ],
      [
        3,
        2,
        1
      ],
      [
        1
      ],
      [
        5,
        1
      ],
      [
        3,
        2
      ],
      [
        2,
        4
      ],
      [
        4,
        2
      ],
      [
        7
      ],
      [
        6
      ],
      [
        4,
        3
      ],
      [
        5,
        6,
        1
      ],
      [
        10,
        3
      ],
      [
        7,
        1
      ],
      [
        12,
        4
      ],
      [
        8,
        3
      ],
      [
        5,
        8
      ],
      [
        17,
        4
      ],
      [
        13
      ],
      [
        18
      ],
      [
        15,
        4
      ],
      [
        13,
        7
      ],
      [
        22,
        6
      ],
      [
        18,
        7
      ],
      [
        13,
        4,
        9
      ],
      [
        24,
        5
      ],
      [
        19,
        3,
        13
      ],
      [
        26,
        8
      ],
      [
        64
      ]
    ]
  },
  draw: ({t,l,r,c,p,ink,paper,muted,A},d)=>{
   p('M162 235 H837 A124 124 0 0 1 837 483 H162 A124 124 0 0 0 162 731 H837','none','#e2e5dd',23)
   ;[[333,235,1],[658,483,-1],[285,731,1]].forEach(([x,y,s])=>{
     p('M'+[x-7*s,y-5]+'l'+[9*s,5]+'l'+[-9*s,5],'none',muted,2)
   })
   d.blocks.forEach((a,i)=>{
     const k=Math.floor(i/10),j=i%10,x=162+(k===1?9-j:j)*75,y=235+k*248
     const off=[0,-64,60]
     if(a.length>1)l(x,y-64,x,y+(a.length>2?60:0),'#9fafaa')
     a.forEach((v,u)=>c(x,y+off[u],4.65*Math.sqrt(v),v>=24?A[4]:v>=10?A[1]:A[2],paper,1.4))
     if([0,9,10,19,20,29].includes(i))t(x,y+(i===29?67:54),d.start+i,20,ink,'m',700,'serif')
   })
   t(65,361,'山脚',25,A[1],'s',700,'serif')
   t(65,391,'早期多是五公顷以下的小园。',17,muted)
   t(919,603,'坡地',25,A[1],'e',700,'serif')
   t(919,633,'相邻的小园开始连片登记。',17,muted,'e')
   t(56,859,'河湾',25,A[4],'s',700,'serif')
   t(56,890,'新增面积最大的果园出现在最后一年。',17,muted)
   ;[4,16,64].forEach((v,j)=>{
    const R=4.65*Math.sqrt(v),x=630+j*122
    c(x,895-R,R,A[[2,1,4][j]],paper);t(x,925,v+' 公顷',16,ink,'m')
   })
 }
},
{
  "slug": "delegation",
  "topic": "trend",
  "style": "journal",
  "name": "阶梯面积保留每次评估的边界",
  "en": "A staircase of task ownership",
  "title": "系统能独立处理的工单升至四分之一",
  "sub": "每轮抽查中，不同处理方式占全部工单的比例",
  "why": "每次抽查只提供一个截面，用台阶保留观测时点，突出最下层的增长。",
  "tags": "阶梯面积 研究进展 阶段 模型 AI 自动化 色阶 堆叠 百分比 step area",
  "note": "按月抽查，未观察月份不插值。每列按当月工单数归一化。",
  "method": "按从老到新的月份排列。每行四项依次为系统独立、人工复核、系统建议、全部人工，归一为 100%。宽 830 像素等分为月份。色带从零开始累加，下层陶土色，越往上越浅。同月内部水平，相邻两月在边界竖直跳变。只给首层关键月份标数字，末值加空心小圆和曲线引注。除首层外，用细纸色分隔同月不同层。",
  "check": "每轮先核对样本量和四档是否互斥，不能用曲线填补抽查空窗。末轮为 25%，曲线引线端点须贴在首层上沿，若末值或月份变化，自动更新文案并检查新引线是否落在空处。",
  "data": {
    "months": [
      "9月",
      "10月",
      "11月",
      "12月",
      "1月",
      "2月",
      "3月",
      "4月",
      "5月",
      "6月",
      "7月",
      "8月"
    ],
    "values": [
      [
        1,
        8,
        22,
        69
      ],
      [
        2,
        9,
        26,
        63
      ],
      [
        2,
        11,
        32,
        55
      ],
      [
        3,
        13,
        36,
        48
      ],
      [
        3,
        18,
        39,
        40
      ],
      [
        5,
        24,
        36,
        35
      ],
      [
        8,
        27,
        35,
        30
      ],
      [
        9,
        31,
        36,
        24
      ],
      [
        13,
        33,
        32,
        22
      ],
      [
        17,
        36,
        27,
        20
      ],
      [
        21,
        34,
        28,
        17
      ],
      [
        25,
        33,
        27,
        15
      ]
    ]
  },
  draw: ({t,l,r,c,p,A,ink,muted,rule,paper,sum},d)=>{
   const colors=[A[0],'#e3aa8e','#ebc9b6','#f2e1d6'],step=830/d.values.length
   ;['系统独立','人工复核','系统建议','全部人工'].forEach((s,k)=>{
     r(101+k*169,148,16,16,colors[k]);t(126+k*169,163,s,17,ink)
   })
   for(let i=0;i<=100;i+=20){
     t(86,644-i*4.3,i+'%',16,muted,'e')
     l(101,638-i*4.3,931,638-i*4.3,rule)
   }
   d.values.forEach((row,i)=>{
     const x=101+step*i
     let y=638
     row.forEach((v,k)=>{
       const h=v*430/sum(row)
       y-=h;r(x,y,step+.35,h,colors[k])
       l(x,y,x+step,y,paper,1.5)
     })
     t(x+step/2,670,d.months[i],17,ink,'m')
     if(i>=5)t(x+step/2,625-row[0]*430/sum(row),row[0]+'%',17,'#702f18','m',700)
   })
   l(101,638,931,638,ink)
   const end=d.values.at(-1),x=931-step/2,y=638-430*end[0]/sum(end)
   p('M740 376 Q'+[x,381,x,y-32],'none',ink,1.6)
   c(x,y-32,4,ink);c(x,y,5,A[0],paper,2)
   t(730,367,'最后一轮',19,ink,'e');t(730,399,'每四单有一单独立完成',20,ink,'e',600)
 }
},
{
  "slug": "density-swarm",
  "topic": "relation",
  "style": "city",
  "name": "让气泡沿一根对数轴自然堆开",
  "en": "Density beeswarm with fixed horizontal positions",
  "title": "人口越密集，步行通勤者往往越多",
  "sub": "每个圆代表一片街区。横向位置是人口密度，圆面积是常住人口，颜色表示步行通勤比例。",
  "why": "只允许气泡上下避让，保留每个街区在横轴上的真实位置。中位线把密集区和长尾分开。",
  "tags": "单轴气泡 蜂群 防碰撞 对数轴 密度 城市 数据新闻 swarm beeswarm density",
  "note": "纵向位置只为让气泡避让，无数值含义。人口密度按每平方公里人数计算。",
  "method": "每条记录包含人口密度、常住人口（千人）、步行占比。横轴 250 至 32000，每次翻倍保持等距。半径为 2.13 乘千人数量的平方根。按大圆到小圆排列，固定每个横坐标，计算与已放置圆相切的上下两个候选纵坐标，筛掉有碰撞者，从剩余位置中取距中线最近者。颜色分五档，中位数在真实数值上算出后再投影。",
  "check": "替换时给 data.rows 传三列数值。密度、人口须为正，步行占比单位是百分数。圆心距至少为半径之和，碰到上下界就整体缩小半径，图例同步缩放。观察趋势时不可据此断言因果。",
  "data": {
    "count": 156
  },
  draw: ({t,l,c,r,steps,scale,ink,muted,rule},d)=>{
   const rows=d.rows
   const sorted=rows.map(a=>a[0]).sort((a,b)=>a-b),n=sorted.length
   const x=v=>85+119*Math.log2(v/250),rad=v=>2.13*Math.sqrt(v)
   const med=(sorted[Math.floor(n/2)]+sorted[Math.ceil(n/2)-1])/2
   const colors=['#d55630','#f8ac65','#d9d6c2','#57b5d2','#006399']
   t(53,161,'步行占比',16,ink)
   colors.forEach((co,i)=>{r(139+i*57,146,55,16,co);if(i)t(138+i*57,184,i*10+'%',14,muted,'m')})
   t(591,161,'常住人口（千人）',16,ink)
   ;[5,30,100].forEach((v,i)=>{const a=750+i*78;c(a,156,rad(v),'none',muted);t(a+rad(v)+6,161,v,14,muted)})
   steps(8,i=>{const v=250*2**i;l(x(v),229,x(v),614,rule,.8);t(x(v),645,v.toLocaleString('en-US'),16,muted,'m')})
   l(x(med),230,x(med),614,ink,1.4,'4 5')
   t(x(med),218,'中位数 '+Math.round(med).toLocaleString('en-US'),17,ink,'m')
   const placed=[]
   ;[...rows].sort((a,b)=>b[1]-a[1]).forEach(([v,pct,w])=>{
     const u=x(v),h=rad(pct),ys=[0],near=placed.filter(([a,b,q])=>Math.abs(u-a)<q+h+1.3)
     near.forEach(([a,b,q])=>{
       const dy=Math.sqrt((q+h+1.3)**2-(u-a)**2)
       ys.push(b+dy,b-dy)
     })
     const y=ys.sort((a,b)=>Math.abs(a)-Math.abs(b)).find(z=>near.every(([a,b,q])=>Math.hypot(a-u,b-z)>q+h+1))
     placed.push([u,y,h])
     c(u,418+y,h,colors[Math.min(4,Math.floor(w/10))])
   })
   t(500,689,'人口密度（人 / 平方公里，对数刻度）',18,ink,'m')
 },
  sample: d=>{
   const steps=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
   const hash=i=>{const a=Math.sin(i*72.91+36)*43571;return a-Math.floor(a)}
   return {rows:steps(d.count,i=>{
     const v=.45+6.05*(hash(i+1)*.5+hash(i+601)*.5)
     return [250*2**v,2+hash(i+261)**5*83+v**2*.56,Math.max(0,v*6-7+hash(i+368)*24)]
   })}
 }
},
{
  "slug": "budget-braid",
  "topic": "flow",
  "style": "report",
  "name": "为预算流向保留每一笔转拨",
  "en": "Budget transfers with traceable funding sources",
  "title": "两千万元更新预算，最终花在哪儿？",
  "sub": "从左到右依次是经费来源、分配部门与项目。色带保留经费来源，最右栏列出项目占比。",
  "why": "预算经过中途分配后仍能追到起点。项目总额可以和右栏占比核对。",
  "tags": "预算流向 资金拨付 桑基图 财务 财政 流向图 项目分析 预算分配 finance sankey transfers",
  "h": 887,
  "note": "单位为万元。每条明细对应一笔最终用途，部门转拨不重复计入支出。",
  "method": "输入每笔来源、部门、项目的从零开始编号和金额。三列分别按来源、部门、用途统计总额，保持同样的每万元高度。中间部门内部按来源和项目排序，为每一笔确定进入和离开两个同高槽。用水平切线的三次贝塞尔带连接，保留中间部门的短直段。项目侧不重置颜色。标签与外侧总额以行中心为基线。",
  "check": "本例每列分别合计 2000，维护类项目合计 700，份额 35%。任何中间节点在左右两边的高度必须相同。若只有两张独立的边表，不能猜出资金经过部门后的具体来源，应改用分段着色。",
  "data": {
    "labels": [
      [
        "年度拨款",
        "专项经费",
        "配套资金"
      ],
      [
        "工程",
        "运营",
        "研究"
      ],
      [
        "场地改造",
        "设备维护",
        "培训",
        "评估"
      ]
    ],
    "rows": [
      [
        0,
        0,
        0,
        530
      ],
      [
        0,
        0,
        1,
        140
      ],
      [
        0,
        1,
        1,
        280
      ],
      [
        0,
        1,
        2,
        100
      ],
      [
        1,
        0,
        0,
        180
      ],
      [
        1,
        1,
        1,
        130
      ],
      [
        1,
        2,
        3,
        240
      ],
      [
        2,
        0,
        0,
        110
      ],
      [
        2,
        1,
        1,
        150
      ],
      [
        2,
        1,
        2,
        80
      ],
      [
        2,
        2,
        3,
        60
      ]
    ]
  },
  draw: ({t,l,p,r,ink,muted,A,rule,paper,sum},d)=>{
   const x=[186,464,728],u=.241,total=sum(d.rows.map(a=>a[3])),pal=['#003686','#10a5cd','#d39c3c']
   const cols=d.labels.map((names,j)=>{
     let top=218
     return names.map((s,i)=>{
       const v=sum(d.rows.filter(a=>a[j]===i).map(a=>a[3])),h=v*u
       const node={s,v,y:top,h,next:top}
       top+=h+(578-total*u)/(names.length-1)
       return node
     })
   })
   ;['资金来源','分配部门','项目'].forEach((s,i)=>t([50,445,747][i],166,s,18,ink,'s',700))
   t(948,166,'占比',17,muted,'e');l(50,187,949,187,rule)
   const band=(a,b,v,z,h,col)=>{
     const m=(a+b)/2
     p('M'+[a,v]+'C'+[m,v,m,z,b,z]+'V'+(z+h)+'C'+[m,z+h,m,v+h,a,v+h]+'Z',col,paper,.8,.91)
   }
   const rows=d.rows.map((a,i)=>({a,i,lo:[]}))
   cols.forEach((col,j)=>[...rows].sort((a,b)=>a.a[j]-b.a[j]||a.a[0]-b.a[0]||a.a[1]-b.a[1]||a.a[2]-b.a[2]).forEach(row=>{
     const node=col[row.a[j]]
     row.lo[j]=node.next;node.next+=row.a[3]*u
   }))
   rows.forEach(({a,lo})=>{
     for(let j=0;j<2;j++)band(x[j]+8,x[j+1],lo[j],lo[j+1],u*a[3],pal[a[0]])
   })
   cols.forEach((col,j)=>col.forEach(({s,v,y,h},i)=>{
     r(x[j],y,8,h,j?ink:pal[i])
     const z=y+h/2
     if(!j){t(167,z-6,s,18,ink,'e');t(167,z+24,v,21,pal[i],'e',700)}
     if(j===1){r(x[j]-49,z-19,106,38,paper);t(x[j]+4,z+6,s+' '+v,16,ink,'m',600)}
     if(j===2){t(749,z+6,s+' '+v,16,ink);t(948,z+6,(v*100/total).toFixed(0)+'%',18,ink,'e',700)}
   }))
 }
},
{
  "slug": "market-bubbles",
  "topic": "compare",
  "style": "report",
  "name": "沿行业基准线排布倍数气泡",
  "en": "Sector benchmarks on a log scale",
  "title": "模组中最悬殊的交期相差 12.5 倍",
  "sub": "每个圆代表一种物料。横向表示最长与最短交期之比，面积表示年采购额。",
  "why": "把多种物料放在一条品类轨道上。即使采购额差几十倍，也能同时看出异常交期。",
  "tags": "行业 气泡阵列 交期 采购 分类 对数 log scale 供应链 倍数 横向气泡",
  "note": "菱形为品类合同基准。倍数用对数轴，圆面积对应采购额，金额单位为万元。",
  "method": "每行输入品类、合同基准、物料数组。物料依次为交期倍数、金额、可选直标。横轴从 1 到 16 倍，等距放 1、2、4、8、16。圆半径等于 2.1 乘金额平方根。同行按金额降序先画大圆，后画小圆，以白描边区分。基准用空白菱形覆盖到最上层。每行只标最靠右的品名，标签与对应色泡共用一根短引线。",
  "check": "检查两组 100 万的圆同大。不能用半径正比金额，不能把对数轴改成线性轴。若倍数超界，增加二的幂刻度并扩大域。标签放右侧不足时改放左侧，交期缺失的物料要从倍数计算中剔除并说明。",
  "data": [
    [
      "原料",
      1.55,
      [
        [
          1.1,
          9
        ],
        [
          1.4,
          51
        ],
        [
          1.78,
          30
        ],
        [
          2.25,
          58
        ],
        [
          2.6,
          12
        ],
        [
          3.4,
          23,
          "树脂"
        ]
      ]
    ],
    [
      "基础加工",
      2.1,
      [
        [
          1.25,
          45
        ],
        [
          1.7,
          33
        ],
        [
          1.8,
          18
        ],
        [
          2.3,
          110
        ],
        [
          2.92,
          68
        ],
        [
          3.2,
          12
        ],
        [
          4.2,
          29,
          "冲压件"
        ]
      ]
    ],
    [
      "模组",
      3.6,
      [
        [
          1.15,
          20
        ],
        [
          1.7,
          25
        ],
        [
          2.4,
          40
        ],
        [
          3.2,
          170
        ],
        [
          4.7,
          52
        ],
        [
          5.2,
          24
        ],
        [
          8.4,
          63
        ],
        [
          12.5,
          148,
          "光学模组"
        ]
      ]
    ],
    [
      "总装",
      2.4,
      [
        [
          1.25,
          14
        ],
        [
          1.7,
          30
        ],
        [
          1.95,
          42
        ],
        [
          2.5,
          110
        ],
        [
          4.3,
          62
        ],
        [
          6.2,
          35,
          "支架"
        ]
      ]
    ],
    [
      "质检",
      1.8,
      [
        [
          1.09,
          6
        ],
        [
          1.29,
          16
        ],
        [
          1.52,
          42
        ],
        [
          2,
          48
        ],
        [
          2.75,
          75
        ],
        [
          3.2,
          9
        ],
        [
          4.8,
          34,
          "探头"
        ]
      ]
    ],
    [
      "包装",
      1.3,
      [
        [
          1.15,
          21
        ],
        [
          1.41,
          27
        ],
        [
          1.55,
          69
        ],
        [
          2.5,
          19,
          "托盘"
        ]
      ]
    ]
  ],
  draw: ({r,t,l,c,poly,muted,ink,paper,rule},d)=>{
   const x=v=>198+164*Math.log2(v),rad=v=>2.1*Math.sqrt(v)
   const diamond=(x,y)=>poly([[x-7,y],[x,y+7],[x+7,y],[x,y-7]],paper,ink,1.6)
   t(51,168,'交期倍数',18,ink,'s',700)
   ;[1,2,4,8,16].forEach(v=>{l(x(v),200,x(v),675,rule,1,'4 4');t(x(v),188,v+'×',16,muted,'m')})
   diamond(200,148);t(218,154,'合同基准',16,muted)
   t(530,154,'年采购额',16,muted)
   ;[10,50,150].forEach((v,i)=>{c(630+106*i,148,rad(v),'none',muted);t(661+i*106,154,v,16,muted)})
   d.forEach(([key,base,items],i)=>{
     const y=246+i*77,col=['#496493','#009788','#0056b3','#763789','#16638b','#378383'][i]
     l(50,y+38,950,y+38,rule,.75)
     t(51,y+6,key,19,ink,'s',600)
     ;[...items].sort((a,b)=>b[1]-a[1]).forEach(([v,val,tag])=>{
       c(x(v),y,rad(val),col,paper,1.4,.9)
       if(tag){const u=x(v)+rad(val);l(u+2,y,u+18,y,muted,1);t(u+24,y+6,tag,16)}
     })
     diamond(x(base),y)
   })
 }
},
{
  "slug": "margin-below",
  "topic": "study",
  "style": "news",
  "name": "用同一条时间轴对照利润和收入结构",
  "en": "Profit over stacked revenue on a shared calendar",
  "title": "利润创新高，哪项收入扩张最快？",
  "sub": "上方单独列出利润，下方把收入拆成三个业务板块。两图按同一财年对齐。",
  "why": "上面的柱子显示利润规模，下面的面积说明哪一部分收入在扩张，不把两种量混进一根轴。",
  "tags": "业绩 财报 时间序列 堆积面积 净利润 收入 柱图 面积图 并排 share earnings",
  "h": 904,
  "note": "金额单位为百万元。收入是三个业务的合计；利润单列，不计入收入堆叠。",
  "method": "每行按年份、利润、基础业务、续约、服务记录。两个线性尺度分别从零开始。利润用相邻留窄缝的柱子，最后两期加深。下图按先基础再续约再服务的顺序累计，将每层上边界与反向下边界连成多边形。相同财年对应同一中心线。只在最右端直接标收入各项名称和终值。",
  "check": "末期总收入 540，三项分别为 210、180、150，利润 104。不可把收入变化直接解释成利润变化。核对上图末柱中心和下图末端垂直对齐，不能用两套独立年份间距。",
  "data": [
    [
      2014,
      23,
      115,
      21,
      9
    ],
    [
      2015,
      32,
      125,
      28,
      12
    ],
    [
      2016,
      35,
      161,
      36,
      16
    ],
    [
      2017,
      31,
      136,
      42,
      20
    ],
    [
      2018,
      46,
      175,
      55,
      32
    ],
    [
      2019,
      47,
      153,
      64,
      39
    ],
    [
      2020,
      51,
      165,
      85,
      44
    ],
    [
      2021,
      74,
      201,
      102,
      63
    ],
    [
      2022,
      76,
      196,
      124,
      86
    ],
    [
      2023,
      79,
      207,
      125,
      101
    ],
    [
      2024,
      83,
      194,
      149,
      122
    ],
    [
      2025,
      104,
      210,
      180,
      150
    ]
  ],
  draw: ({r,l,t,scale,ink,muted,rule,paper,poly},d)=>{
   const x=scale(0,11,139,831),a=scale(0,120,381,177),b=scale(0,600,773,478)
   ;['利润','收入构成'].forEach((s,j)=>t(50,j?450:156,s,19,ink,'s',700))
   ;[0,40,80,120].forEach(v=>{l(105,a(v),862,a(v),rule);t(90,a(v)+5,v,15,muted,'e')})
   ;[0,200,400,600].forEach(v=>{l(105,b(v),862,b(v),rule);t(90,b(v)+5,v,15,muted,'e')})
   d.forEach(([year,v],i)=>{
     r(x(i)-28,a(v),56,a(0)-a(v),i>9?'#006783':'#52b8c5')
     t(x(i),a(v)-9,v,16,ink,'m',i>9?700:400)
     if(i%2===0||i===11)t(x(i),804,year,16,ink,'m')
   })
   let base=d.map(()=>0)
   ;['基础','续约','服务'].forEach((s,j)=>{
     const v=d.map((row,i)=>base[i]+row[2+j])
     poly([...v.map((q,i)=>[x(i),b(q)]),...base.map((q,i)=>[x(i),b(q)]).reverse()],['#173945','#15798a','#83d3d9'][j],paper,1)
     const y=b((v.at(-1)+base.at(-1))/2)
     t(848,y+5,s+' '+d.at(-1)[2+j],17,ink,'s',600)
     base=v
   })
 }
},
{
  "slug": "rent-bands",
  "topic": "space",
  "style": "city",
  "name": "沿轨道辨认两处租金高地",
  "en": "Banded rent surface with a transport overlay",
  "title": "沿地铁向南，租金在两处抬头",
  "sub": "每个小格代表一个街区。颜色按每平方米月租金分档，黑线为轨道，圆点为站点。",
  "why": "先让连续色带形成城市轮廓，再用一条轨道和几个直接地名解释高值区的位置。",
  "tags": "热岛 租金地图 分级设色 轨道网 城市经济 等值线 地图 住宅 租金 grid map choropleth",
  "h": 852,
  "note": "虚构城市，单位为元 / 平方米。水面和研究边界外留白，灰点为缺少有效租约的街区。",
  "method": "用 49 列 47 行方格，每格 13 像素。data.grid 可给每格租金数值，null 留白，负数标为缺测。示例在两个站点附近合成双峰，不代表真实地区。将租金四舍五入为整数，再按 25、35、45、55、65 分档。先画底图，再用粗白细黑双描边突出轨道，站名只留在研究范围右侧，通过折线与站点对齐。保留图例与地图之间的空白。",
  "check": "单位与币种必须写清，不可对无有效观测的区域插值着色。用真实网格时坐标、地铁点位和范围要同时替换。西向的河面不应被画成最低价格。检查最高档只落在两个核心周边。",
  "data": {
    "centers": [
      [
        21,
        12,
        57
      ],
      [
        28,
        33,
        50
      ]
    ],
    "stops": [
      [
        "岭北",
        15,
        5
      ],
      [
        "学府",
        21,
        12
      ],
      [
        "西苑",
        22,
        18
      ],
      [
        "桥东",
        30,
        24
      ],
      [
        "新街",
        28,
        33
      ],
      [
        "海港",
        31,
        41
      ]
    ]
  },
  draw: ({r,t,l,c,line,steps,ink,paper,muted},d)=>{
   const x=i=>62+i*13,y=j=>175+j*13,cols=['#d8edf1','#acd9e9','#70bedc','#3398c8','#17669c','#123c65']
   steps(47,j=>steps(49,i=>{
     const v=d.grid[j][i]
     if(v==null)return
     if(v<0)c(x(i),y(j),2.4,muted)
     else r(x(i)-6.5,y(j)-6.5,13.15,13.15,cols[Math.max(0,Math.min(5,Math.floor((Math.round(v)-15)/10)))])
   }))
   const route=d.stops.map(([,a,b])=>[x(a),y(b)])
   line(route,paper,9);line(route,ink,3)
   d.stops.forEach(([s,a,b],i)=>{
     const u=x(a),v=y(b),v2=227+101*i
     const pts=[[u,v],[u+32,v],[673,v2],[710,v2]]
     line(pts,paper,2.5);line(pts,ink,.8)
     c(u,v,7,paper,ink,2.8)
     t(720,v2+7,s,20,ink,'s',600)
   })
   t(837,203,'月租金',17,muted)
   cols.forEach((s,i)=>{r(838,228+i*48,24,46,s);t(873,256+i*48,['< 25','25–34','35–44','45–54','55–64','≥ 65'][i],16)})
 },
  sample: d=>{
   const steps=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
   return {stops:d.stops,grid:steps(47,j=>steps(49,i=>{
     const land=((i-24)/21)**2+((j-22)/23)**2<1+.06*Math.sin(i*2+j)
     const riv=i-9-2.5*Math.sin(.36*j)
     return !land||Math.abs(riv)<1.15?null:(i+j*37)%113===9?-1:18+Math.max(...d.centers.map(([a,b,k])=>k*Math.exp(-.012*((i-a)**2+(j-b)**2))))+3*Math.cos(.63*i+j*.45)
   }))}
 }
},
{
  "slug": "revision-cloud",
  "topic": "range",
  "style": "lab",
  "name": "雨云图里分开原始样本和分布",
  "en": "Raincloud with a raw sample strip",
  "title": "平均用时接近，排队体验却不同",
  "sub": "两处借阅台的等待分钟数。上方半云是平滑密度，中线是四分位区间，下方逐点保留观测。",
  "why": "一组集中在中间，一组两端聚集。原始点让读者能核对密度轮廓中出现的两个峰。",
  "tags": "半小提琴 雨云图 核密度 箱线图 分布 KDE raincloud violin",
  "note": "两组各 24 次观测。高斯核带宽固定为 1.1 分钟，密度高度共用同一倍率。",
  "method": "每行输入组名与分钟数列。用统一带宽 1.1 的高斯核，在 0 到 26 分钟每隔 0.125 分钟采样一次并除以样本量与归一系数。把密度向上闭合，两个分布共用同一高度倍率。下方另画线性插值四分位带、白心中位数和错列散点。原始点只能垂直错开。",
  "check": "核密度不是原始次数，不能给不同分组各自拉满高度。所有点必须落在对应原值的横坐标。检查端点是否截断长尾；负数若不合理应暂停核对。数据更新后须重看分布，不能硬保留双峰结论。",
  "data": [
    [
      "一楼",
      7,
      8,
      8,
      9,
      9,
      10,
      10,
      11,
      11,
      11,
      12,
      12,
      12,
      12,
      13,
      13,
      13,
      14,
      14,
      15,
      15,
      16,
      16,
      17
    ],
    [
      "二楼",
      3,
      4,
      4,
      5,
      5,
      6,
      6,
      6,
      7,
      7,
      8,
      9,
      15,
      16,
      17,
      17,
      18,
      18,
      18,
      19,
      19,
      20,
      20,
      21
    ]
  ],
  draw: ({t,l,c,poly,line,ink,A,muted,scale,rule,steps,sum},d)=>{
   const x=scale(0,26,158,942)
   ;[0,5,10,15,20,25].forEach(v=>{l(x(v),165,x(v),621,rule,.7);t(x(v),659,v,17,muted,'m')})
   d.forEach(([s,...a],i)=>{
     const y=307+i*233,col=A[i]
     a.sort((v,w)=>v-w)
     const q=p=>{const u=(a.length-1)*p,k=Math.floor(u);return a[k]+(a[k+1]-a[k])*(u-k)}
     const pts=steps(209,j=>[x(j/8),y-sum(a.map(v=>Math.exp(-.5*((j/8-v)/1.1)**2)))/(a.length*1.1*Math.sqrt(2*Math.PI))*840])
     poly([[x(0),y],...pts,[x(26),y]],col,null,1,.24);line(pts,col,2.5)
     t(57,y,s,21,ink,'s',700);l(x(0),y,x(26),y,muted,.8)
     l(x(q(.25)),y+23,x(q(.75)),y+23,col,8)
     c(x(q(.5)),y+23,7,'white',ink,2)
     const seen={}
     a.forEach(v=>{const k=seen[v]||0;c(x(v),y+48+k*10,4,col);seen[v]=k+1})
   })
   t(945,693,'分钟',18,ink,'e')
 }
},
{
  "slug": "binding-chords",
  "topic": "flow",
  "style": "atlas",
  "name": "让有向弦带区分调出与接收",
  "en": "Directed ribbons with split incoming and outgoing arcs",
  "title": "清晨的车，调去了哪里？",
  "sub": "色带从实色外圈出发，箭头指向空心接收区。每种颜色固定代表调出站，右侧单列净调入。",
  "tags": "有向弦图 车队 交接 入度 出度 自行车 周转 关系网络 调入调出 directed chord ribbon flow",
  "why": "同一对站点可以双向转运。每个站点在圆周上分开出入两段，读者能沿颜色追到终点。",
  "h": 940,
  "spec": {
    "paper": "#11272d",
    "ink": "#fcf1d6",
    "muted": "#b6cdca",
    "rule": "#5f797e"
  },
  "note": "清晨一次调度批次。每辆车只转运一次。净调入是接收减调出，各站相加为零。",
  "method": "行是发出站，列是接收站，矩阵不要求对称。六段外圈长度按每站调出与调入之和分配。每段前半按行和画实心带，余下按列和画空心带。非零调拨从对应实心段切出角槽，在接收站空心段切出等长角槽。带子沿来源圆弧起步，两侧用二次贝塞尔曲线汇入接收槽，末端内缩并加朝外三角箭头。颜色始终按来源站。右栏逐站核算净额。",
  "check": "甲站调出 42 辆、调入 32 辆，净调入 −10。检查总流出等于总流入，净额合计为零。对角线固定为零，反向非零的两笔必须分别占据两条带，不可以合并为无向交集。",
  "data": {
    "names": [
      "甲站",
      "乙站",
      "丙站",
      "丁站",
      "戊站",
      "己站"
    ],
    "counts": [
      [
        0,
        0,
        12,
        0,
        30,
        0
      ],
      [
        11,
        0,
        0,
        28,
        0,
        0
      ],
      [
        0,
        9,
        0,
        0,
        0,
        24
      ],
      [
        8,
        0,
        0,
        0,
        15,
        0
      ],
      [
        0,
        17,
        21,
        0,
        0,
        0
      ],
      [
        13,
        0,
        0,
        18,
        0,
        0
      ]
    ]
  },
  draw: ({t,p,l,c,ring,polar,tau,steps,sum,ink,muted,rule,paper},d)=>{
   const n=d.names.length,gap=.062,out=d.counts.map(sum),inward=d.names.map((_,i)=>sum(d.counts.map(row=>row[i])))
   const u=(tau-gap*n)/(2*sum(out)),x=383,y=505,R=266,pt=(a,r=R)=>polar(x,y,r,a)
   const cols=['#ffb67c','#ff7667','#f0ca69','#a8d692','#61d9c3','#81b3f1'],origin=[],dest=[]
   t(787,219,'站点',16,muted);t(948,219,'净调入',16,muted,'e')
   let a=-.51
   d.names.forEach((s,i)=>{
     const mid=a+u*out[i],end=mid+u*inward[i],col=cols[i]
     origin.push(a);dest.push(mid)
     if(mid>a)ring(x,y,R+8,R+30,a,mid,col)
     if(end>mid)ring(x,y,R+8,R+30,mid,end,'none',col,2.2)
     const [tx,ty]=pt((a+end)/2,332)
     t(tx,ty+6,s,19,col,'m',700)
     const z=279+i*71,v=inward[i]-out[i]
     l(781,z+25,948,z+25,rule,1)
     c(793,z-6,6,col);t(811,z,s,17,ink)
     t(943,z+1,(v>0?'+':'')+v,22,col,'e',700)
     a=end+gap
   })
   d.counts.forEach((row,i)=>row.forEach((v,j)=>{
     if(!v)return
     const a=origin[i],b=a+v*u,z=dest[j],w=z+v*u,q=' Q383,505 '
     p('M'+pt(a)+'A266,266 0 0 1 '+pt(b)+q+pt(z,243)+'L'+pt((z+w)/2,269)+'L'+pt(w,243)+q+pt(a)+'Z',cols[i],paper,1.7,.86)
     origin[i]=b;dest[j]=w
   }))
   t(783,743,'调度 '+sum(out)+' 辆',19,ink,'s',700)
 }
},
{
  "slug": "thermal-candles",
  "topic": "trend",
  "style": "field",
  "name": "将最高温和最低温画成一排烛芯",
  "en": "Temperature candles with warm nights",
  "title": "夜晚也热的日子连成了片",
  "sub": "蜡烛上沿是最低温，火苗尖端是最高温。红色蜡身表示最低温仍达到 25°C。",
  "why": "把白天的峰值落在细小的火苗尖端，整根蜡身留给夜温，突出无法降温的夜晚。",
  "tags": "象形图 温差 日高低温 统计 日历 连续高温 温度 蜡烛图 weather glyphs candlestick",
  "note": "模拟月度观测，单位为摄氏度。蜡身从 16°C 起画，比较实际温度请看刻度。",
  "method": "按日记录低温与高温。横排 30 个等宽槽，以 16 至 40 的共同纵轴映射温度。蜡身宽 16，底端统一 16，上沿到最低温。细芯连接最高温，顶端闭合火焰路径，尖端精确停在最高温。25 度虚线穿过蜡身。找出最长的连续达标区间，在该段上方放一条带端帽的括线。",
  "check": "高温不能低于低温。示例从第 10 日到第 19 日连续 10 晚达到 25°C。用其他月份时按实有天数重分槽位，低于 16°C 必须下移轴下界，不能截去。",
  "data": [
    [
      18,
      28
    ],
    [
      20,
      29
    ],
    [
      19,
      31
    ],
    [
      21,
      31
    ],
    [
      22,
      32
    ],
    [
      22,
      31
    ],
    [
      24,
      34
    ],
    [
      25,
      34
    ],
    [
      24,
      33
    ],
    [
      25,
      35
    ],
    [
      25,
      34
    ],
    [
      26,
      35
    ],
    [
      27,
      36
    ],
    [
      28,
      38
    ],
    [
      29,
      39
    ],
    [
      28,
      36
    ],
    [
      27,
      37
    ],
    [
      26,
      36
    ],
    [
      25,
      34
    ],
    [
      23,
      32
    ],
    [
      22,
      33
    ],
    [
      22,
      32
    ],
    [
      23,
      32
    ],
    [
      25,
      34
    ],
    [
      26,
      35
    ],
    [
      24,
      32
    ],
    [
      22,
      33
    ],
    [
      23,
      32
    ],
    [
      21,
      31
    ],
    [
      19,
      30
    ]
  ],
  draw: ({t,r,l,p,ink,scale,muted,rule},d)=>{
   const x=scale(0,d.length-1,112,926),y=scale(16,40,634,206),red='#bd3724'
   ;[16,20,25,30,35,40].forEach(q=>{l(94,y(q),946,y(q),q===25?red:rule,1,q===25?'4 3':'');t(83,y(q)+6,q+'°',16,q===25?red:muted,'e')})
   let k=0,longest=0,last=0
   d.forEach(([lo,hi],i)=>{
     const a=x(i),b=y(hi),z=y(lo),hot=lo>=25
     k=hot?k+1:0
     if(k>longest){longest=k;last=i}
     l(a,z,a,b+8,ink,1.6)
     p('M'+[a,b]+'c-1,8 -10,16 -6,22 q6,9 12,0 C'+[a+11,b+16,a+2,b+6,a,b]+'Z',hot?'#df6c2a':'#d6a247')
     r(a-8,z,16,y(16)-z,hot?red:'#64808c')
     if((i+1)%5===0||i===0)t(a,665,i+1+' 日',16,muted,'m')
   })
   if(longest){
     const a=x(last-longest+1)-9,b=x(last)+9
     l(a,168,b,168,red,2);l(a,168,a,182,red,2);l(b,168,b,182,red,2)
     t((a+b)/2,154,'连续 '+longest+' 晚',18,red,'m',700)
   }
 }
}
]
