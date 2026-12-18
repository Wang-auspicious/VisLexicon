import { editionStyle } from './edition-search.js'
import { queryRequirements } from './discovery-scopes.js'

export const normalize = s => String(s || '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()
export const compact = s => normalize(s).replace(/[^\p{L}\p{N}]/gu, '')

// One group is one concept, no matter how many paraphrases it contains.
// English terms are matched on word boundaries so e.g. "ps" cannot match "tips".
const alternatives = [
  '顶部|顶端|页首|上沿|页顶|最上面|at the top',
  '底部|底端|页底|最下面|下沿|at the bottom',
  '靠左|左侧|左边|左面|左手边|left side|on the left',
  '右边|右侧|靠右|右面|右手边|right side|on the right',
  '表格行|整行|逐行|一行行|一行一行|row by row',
  '表格列|整列|逐列|一列列|一列一列|column by column',
  '一组组|一个个|轮流|依次|挨个|依序|依次播放|按顺序|one at a time',
  '固定|固定不动|不移动|不跟着动|保持原位|原地|不挪动|别动|stay fixed',
  '页签|标签页|顶栏|选项卡|导航标签|选中条|tab bar',
  '上升|升高|增长|增幅|上涨|提高|growth|increase',
  '减少|降低|下滑|下降|跌幅|降幅|下降幅度|decrease|decline',
  '期限|交付时间|交付日|到期|截止|限期|到期日|截止日期|due date|deadline',
  '引用|引文|语录|原话|引语|quote|quotation',
  '责任人|谁负责|负责人|责任归属|分工|owner',
  '箭头|指针|指向|小箭头|arrow|pointer',
  '变暗|暗下来|压暗|暗掉|暗下去|聚光灯|留亮|蒙层|变灰|灰下去|dim|spotlight',
  '放大镜头|拉近|推近|整页放大|zoom in',
  '盈利|利润|净利|毛利|收益|profit|earnings',
  '加减|减去|增减|增量|正负变化|正负贡献|增减额|contribution|deltas',
  '预算超支|预算|超支|预算额|没花完|花超|节余|超预算|花剩|结余|budget|overspend',
  '推荐方案|首选方案|主推|优选|首选|最推荐|优先推荐|推荐项|preferred option',
  '计划工期|原计划|实际工期|计划时间|工期偏差|实际时间|计划与实际|交付延期|planned versus actual',
  '风险项|风险任务|风险清单|风险排序|风险等级|风险管理|risk register',
  '海浪|浪花|波浪|水浪|waves|surf',
  '小折线|迷你趋势图|迷你曲线|行内趋势|小趋势图|小折线图|迷你折线|sparklines',
  '差好几倍|差几倍|相差倍数|相差很大|量级跨度|对数刻度|倍数对照|logarithmic scale',
  '水光|水下光斑|水面反射|游泳池底|池水波纹|光纹|焦散|caustics',
  '发霉|长霉|霉变|霉斑|霉点|霉菌|mold stains',
  '破口|撕破|撕烂|撕开|撕裂|裂缝|口子|破损|torn edges|tears',
  '画册|摊开|书脊|书页|装订线|打开的书|open book|book spine',
  '背包|帆布包|帆布袋|布袋|托特包|帆布手袋|tote bag',
  '工作计划|工期|工时|进度安排|排期表|任务规划|计划日期|项目排期|schedule',
  '运动轨迹|运动分解|动作分解|连续定格|频闪摄影|频闪|连拍|运动残影|stroboscopic|motion sequence',
  '玻璃反光|镜片反光|眼镜反光|反射光|消反光|glasses glare|reflections',
  '摩尔纹|摩尔干涉|摩尔条纹|莫尔纹|莫尔条纹|moire|moiré',
  '圆环轮播|环形轮播|旋转木马|相册轮播|轮换照片|一圈照片|转到前面|carousel',
  '旋转模糊|旋转拖影|旋焦|旋转轨迹|旋转动态|旋转长曝光|spin blur',
  '火车|两列车|列车|铁路|时刻表|到站|train|rail',
  '合格率|合格比例|合格占比|达标比例|达标率|pass rate',
  '生存曲线|在险人数|在场人数|还剩多少人|随访|留存|删失|失访|survival|kaplan meier',
  '投入更少|更低成本|低成本|成本更低|更少成本|成本最低|成本和效果|成本效益|效率前沿|pareto|efficiency frontier',
  '一分为二|左右各半|左右半幅|各占一半|对折|split halves',
  '光圈|开合|虹膜|快门|aperture|iris',
  '故障艺术|视频故障|花屏|错帧|关键帧丢失|丢帧|掉帧|丢失关键帧|跳帧|帧撕裂|datamosh|datamoshing|glitch',
  '智能眼镜|眼镜商品|ar眼镜|ai眼镜|smart glasses',
  '头戴显示器|头显|虚拟现实|vr头盔|headset|vr',
  '零件拆解|分层拆解|结构拆解|拆解图|爆炸图|exploded view',
  '模型校准|预测概率|置信度校准|预测把握|预测把握度|calibration curve',
  '模型评测|模型测试|评测结果|性能对比|benchmark',
  '初筛|纳入排除|剔除|排除项|未入选|未入组|淘汰|screening',
  '峰谷|波峰|波谷|峰值|最高点|peaks',
  '剪影填充|镂空字|字腔|字内填图|文字蒙版|透出|剪影里',
  '标注|写上|标出|标明|标签文字|直接标|labelled|annotate',
  '占比|占多少|比重|比例带|百分比|份额|百分之|proportion|percentage',
  '横向|横排|横条|水平条|水平带|横着|horizontal',
  '折线拐点|转折点|拐点|折点|转折处|折线节点|turning point',
  '分组柱|柱子|多组柱|成组柱|簇状柱|grouped bars|column chart',
  '最高点|峰顶|峰值|最高值|顶点|peaks',
  '花卉|花朵|花瓣|鲜花|花心|花丛|flower|flowers|petals',
  '时间轴|时间线|大事记|年代轴|年表|发展历程|timeline',
  '小旗|旗标|旗杆|旗子|flag',
  '一个一个|逐项|逐条|依次|逐步|逐个|按序|一项一项|一个接一个|轮流|one by one',
  '小框|窄框|移框|细框|方框|框选|画个框|矩形框|travel frame',
  '推近|放大到|镜头推|推进去|镜头拉近|推进|靠近看|push in|camera push',
  '浮起|浮起来|抬起|抬高|隆起|凸起|局部浮起|微微上浮|lift up|local lift',
  '露出|显露|显影|浮现|冒出|揭开|揭出|逐步出现|慢慢出现|reveal',
  '技术栈|分层架构|应用层|架构图|各层架构|系统架构|layer stack|technology stack',
  '底边线|下划线|底下的线|下横线|下边线|底部短线|underline',
  '日历|年历|周历|月历|每周|周视图|calendar|weekly',
  '音乐|歌曲|听歌|播放记录|歌单|收听|music|songs|listening',
  '房租|租金|租房|房屋租赁|rental|rent',
  '漏斗|转化率|转化漏斗|逐级转化|漏斗图|conversion|funnel',
  '下单|付费转化|购买转化|支付转化|加购物车|checkout',
  '问卷回收|回收率|收回|回收|有效答卷|response rate',
  '划痕|刮痕|擦伤|擦痕|细划|刮花|scratch',
  '戒指|首饰|黄金铂金|珠宝|金饰|项链|jewelry|jewellery',
  '剔透|透亮|通透|清透|晶莹|translucent',
  '碎字|炸裂|炸开|炸碎|文字爆炸|爆裂|碎裂|shattered',
  '双色|两色|两种颜色|双调|双色调|duotone|two-tone',
  '花窗|花瓣形|波浪边|波边|波浪花边|花瓣取景|scallop|floral aperture',
  '红蓝|红青|立体偏移|anaglyph',
  '液态金属|水银|液态铬|液态银|汞滴|liquid metal',
  '发光边|亮边|微光边|细边|细描边|描边高光|rim light',
  '深色|暗黑|暗色|深黑|dark',
  '键盘操作|快捷键|全键盘|键盘流|shortcuts|hotkeys|keyboard',
  '骨架屏|加载中|加载态|加载占位|loading state|skeleton',
  '没数据|无数据|空状态|暂无内容|没有数据|empty state',
  '出错|请求失败|错误态|异常状态|错误状态|error state|failure',
  '前端设计|前端开发|frontend design|front-end design|frontend-design',
  '海岸|海边|浪花|海浪|海滩|海滨|沿岸|shore|coast|beach',
  '边境牧羊犬|边牧|border collie',
  '宠物犬|狗狗|小狗|犬种|犬类|狗子|puppy|dog',
  '锻炼|健身|塑形|运动后|健美|fitness|workout',
  '身材|体型|体态|身形|body shape|physique',
  '文字成图|文字成像|文字即图像|文字纹理|微型排字|字拼|排成轮廓|typographic portrait|microtype',
  '浮雕|凸雕|墙雕|浅浮雕|relief|embossed',
  '马赛克|镶嵌|mosaic',
  '拼豆|熔珠|fuse bead|perler',
  '等大|大小一致|等幅|同样大|等宽|equal size',
  '百叶窗|百叶|窗帘|blinds',
  '纸张卷起|卷起的纸|卷角|翻角|折角|page curl',
  '旅行纪念|旅行手帐|旅行手账|游记|旅行日记|旅行日志|travel diary',
  '保持原样|原样保留|不改动|原封不动|原照|原图|原照片|不变|original photograph',
  '镂出|镂空|挖空|透出|字里透|透过文字|镂字|cutout type',
  '流体|黏连|液滴|粘连|流动形状|融到一起|自然融合|gooey|blob|metaball',
  '厚重|厚实|厚版|挤出字|厚度|厚字|厚体|extruded type',
  '手绘涂鸦|涂鸦小人|人物涂鸦|涂鸦重构|重绘|doodle reconstruction',
  '水账|水流|用水|水站|水处理|用水量|水从|water flow',
  '三列|三栏|三段|三层|三级|三组|three columns',
  '布料去皱|熨平|去褶皱|消掉褶子|去皱|除皱|抚平|smooth wrinkles',
  '切片|切条|分切|竖条|竖幅|切成条|长条切割|slices',
  '编号|序号|序列号|numbering', '跟着走|随行|跟随|一路跟|追踪|随动|tracking',
  '筛选|入组|剔除|排除项|分流|样本筛选|screening|cohort',
  '问卷|量表|调查|调研|likert|survey', '中立|中性选项|中线|正中|居中|neutral',
  '满意|满意度|赞成|反对|五档|五点量表|李克特|likert scale',
  '五档|五级|五种回答|五个选项|五点量表|five point',
  '样本|抽样|受试者|样本量|研究对象|samples', '填色|差额|涂色|曲线间|差距|差异填充|gap',
  '气温|温度|温差|最高温|最低温|高温|低温|temperature', '流量图|流向|流动图|桑基|来去|流量分配|flow diagram',
  '原料|材料|用料|原材料|物料|material balance', '制造|工厂|工艺|工序|生产流程|生产线|manufacturing',
  '损失|损耗|浪费|废料|耗损|流失|waste', '供水|用水|水账|水源|水量|水资源|water supply',
  '等候|等待|排队|候诊|waiting', '时长|时间|用时|耗时|时间长短|duration',
  '相关性|相关期|相关系数|相关关系|correlation', '滞后|延后|延迟|几个月|时间差|lag',
  '纸面|纸质|纸张表面|纸纹|paper texture',
  '昼夜|日夜|清晨|早晨|早上|拂晓|日出|晨光|morning|dawn',
  '入夜|午夜|深夜|夜晚|半夜|夜间|night|midnight',
  '落日|暮色|黄昏|傍晚|晚霞|夕阳|日落|sunset|dusk|twilight',
  '玻璃房|花房|温室|暖房|玻璃屋|greenhouse',
  '九格|九张|九宫格|3x3|3×3|九宫图|nine panel',
  '助眠|入睡|睡眠|睡觉|失眠|睡前|sleep', '夜间模式|夜间主题|暗夜|深色模式|dark theme|dark mode',
  '中英文|双语|英文一行|中英|两种语言|bilingual', '卫星|遥感|星载|卫星影像|gis|satellite',
  '控制台|控制面板|后台系统|监控系统|监测|指挥中心|console',
  '三维字|厚版字|挤出字|挤出|立体字|立体标题|字厚|extrusion|extrude',
  '四色错网|套色|错网|套印|印刷套色|错版|套色不准|misregistration|cmyk',
  '除尘|灰尘|灰点|脏点|灰毛|除灰|尘点|dust', '数码产品|电子产品|电子设备|3c配件|3c产品|electronics',
  '衣服|服装|衣物|衣饰|穿着|garment|clothing|clothes', '布料|织物|面料|布匹|fabric|textile',
  '皱了|褶子|褶皱|皱褶|去皱|去褶|压痕|熨平|皱纹|wrinkles|creases', '纹路|肌理|纹理|质感|触感|texture',
  '书籍封面|书封|书籍装帧|书皮|图书封面|book cover', '腰封|书腰|腰带|书带|belly band',
  '目录条|导航条|章节底色|页签栏|章节导航|顶部目录|高亮条|导航栏|导航块|navigation bar',
  '表中|表里|表格|数据表|表头|列头|table', '一行|每行|行尾|每个指标|逐行|each row',
  '通勤时间|公里数|时间距离|时间地图|旅行时间|出行时间|行车距离|travel time',
  '距离|远近|公里|里程|distance', '刻度|数轴|横坐标|横轴|坐标轴|axis',
  '划分|切分|分为|分界|分割|分组|split',
  '山谷|山脉|山景|山地|群山|mountain|mountains', '湖面|湖泊|湖景|湖水|lake',
  '旅行|旅游|出游|游记|旅途|travel', '街区街景|街景|街道|街头|马路|街道照片|street',
  '建筑|楼层|楼房|楼宇|大楼|每一层|每层|楼体|building',
  '分层|层层|叠层|layered', '地图|地图纸|街道图|map',
  '地标|标志建筑|标志性建筑|代表性建筑|标志物|landmark|landmarks',
  '杂志拼贴|拼贴|拼图|剪贴|collage', '竹林|竹影|竹子|bamboo',
  '纸张|纸上|纸面|paper', '影展|展览|艺术展|画展|展会|exhibition',
  '错落|高低错落|上下错位|错景|错开|高差|staggered',
  '一圈字|环形字|环绕字|文字环绕|rotating type', '柔光|柔光箱|柔光带|diffuser',
  '光斑|亮斑|焦散|亮线|波纹|反射光|caustic', '瞳孔|双眼|眼部|眼神|眼睛|eyes',
  '加大|拉大|看细节|局部放大|放大|放大区域|enlarge',
  '四格|四个格|四宫格|四分区|2x2|2×2|quadrant', '页右|页边|页侧|侧边|侧栏|边上|边栏',
  '评价|测试结果|测评|评测|评估|考评|evaluation',
  '面积|面积图|面积变化|面积堆叠|area', '堆在一起|蜂群|堆开|避让|swarm',
  '颜色变换|改色|对比修复|自动修复|自动改|自动校正|更正|修正',
  '去除|删除|移除|消除|消掉|修掉|去掉|除掉|除去|擦去|清除|remove',
  '分多步|分步|步骤式|多步|分阶段|multi step', '滚动|滚轮|卷动|scroll',
  '正投影|平行投影|orthographic', '空间感|透视感|进深感|景深|depth',
  '双栏|两栏|二栏|两列|左右分栏|two columns', '上下两块|上下两幅|对半|上半|下半|上下各|分屏|上下双联',
  '弧形|弧面|弧线|弯曲|弯弯|曲面|curved',
  '多图|多张照片|组图|照片墙|画廊|长廊|gallery',
  '肖像|人像|portrait', '文字|字体|字形|文本|typeface|lettering|typography',
  '镂空字|文字镂空|大字镂空|字腔|字里藏图|文字蒙版|字内填图|文字填图|标题填图|标题里的|字中图',
  '线描|手绘线稿|线稿|线条画|line art', '第一页|封面|首页|扉页|title page|cover',
  '目录|章标题|下一章|章节|页签|章节名|进度导航|chapter|tabs',
  '平滑|形态变换|平滑切换|形变转场|变形转场|morph|smooth transition',
  '滑到|滑向|滑过去|移到|跟随|滑动|滑块|滑移|平移|跟着走|挪到|移动到|滑行|sliding',
  '高亮|突出|强调|选中|聚光|标亮|凸显|着重|highlight|callout',
  '局部放大|放大窗|放大镜|放大区域|放大细节|细节放大|inset|magnifier|zoom in',
  '静态|单页|版式|构图|排版|布局|layout|static slide',
  '折扇|纸扇|扇面|扇子|扇形|folding fan', '折叠|折页|折痕|折面|fold',
  '折线|走势|趋势|趋势线|line chart|time series', '火花线|迷你图|微趋势|迷你折线|行尾|sparkline',
  '页边|页旁|边栏|旁批|侧批|旁注|边注|页外|margin notes',
  '海拔|高程|地形剖面|elevation', '综述|文献回顾|文献梳理|literature review',
  '答辩|学术汇报|研究汇报|论文|科研|学术|research',
  '异常值|离群|意外数值|异常数字|异常点|outlier', '缺失|缺报|空缺|空值|缺测|missing',
  '点阵|网点|半色调|halftone', '热图|热力图|色阶矩阵|色块矩阵|heatmap|heat map',
  '矩阵|方阵|matrix', '聚类|聚类树|树状图|层次聚类|dendrogram|clustering',
  '气泡|泡泡图|bubble|bubbles', '条形图|柱状图|柱形图|柱图|横条|bar chart',
  '桑基|桑吉|流向图|sankey|alluvial', '弦图|弦带|chord diagram',
  '对数|log|logarithmic|几个数量级', '堆积|堆叠|堆叠在一起|stacked|stacking',
  '树图|矩形树|treemap', '规模与占比|马赛克图|变高条形图|mekko|marimekko',
  '冰山|隐形成本|隐藏成本|水面以下|水线|iceberg', '采购|供应链|供应商|供货|supply',
  '路径|小径|路线|轨迹|弯路|小路|path', '阶梯|台阶|一级一级|阶梯状|阶梯面积|step chart',
  '剖面|截面|横切面|纵切面|切面|切开|section view',
  '花期|开花|物候|植物年历|phenology', '年轮|树轮|tree rings',
  '等时|通勤圈|时间圈|可达性|能到哪|isochrone|travel time',
  '地铁|站点|车站|轨道交通|两站|列车|rail|subway|metro',
  '过河|跨河|绕桥|河流|隔河|两岸|river crossing',
  '流入|调入|接收|inflow', '流出|调出|转拨|outflow',
  '置信度|把握|准确度|校准|可靠性|calibration|confidence|reliability',
  '误报|报错|假阳性|误判|false positive', '漏报|漏掉|漏判|漏检|假阴性|false negative', '阈值|临界值|门槛|threshold',
  '火山图|差异表达|volcano|differential expression', '小提琴|雨云|violin|raincloud',
  '箱线|箱形图|箱须|盒须|box plot|boxplot', '直方|histogram', '点图|散点|scatter|dots',
  '韦恩图|维恩图|集合交集|venn', '客户|客群|顾客|customers', '共有|共同|共用|重合|重叠|overlap',
  '三联|三幅|三张|三条|三个长条|triptych', '双联|双幅|两幅|两张|diptych',
  '正方形|方形|正方|方图|1:1|square', '竖版|竖屏|竖图|竖构图|纵向构图|vertical poster',
  '横版|横屏|横图|横构图|宽屏|landscape format',
  '修复|还原|修补|修整|修理|restore|repair', '移除反射|眼镜反光|眼镜|镜片|镜框|glasses',
  '裂口|破损|划痕|裂痕|裂纹|磨损|折痕|scratches', '光路|光照|光线|布光|打光|lighting',
  '抠图|去背|换底|换背景|去背景|取出主体|抠出|抠出来|cutout|remove background|matting',
  '头发|发丝|飞发|碎发|毛发|hair', '绿边|溢色|绿幕|色边|去绿|边缘带绿|spill',
  '玻璃杯|玻璃瓶|玻璃器皿|透明器皿|glassware', '反光|反射|高光|倒影|reflection|glare',
  '磨皮|修肤|肤质|毛孔|皮肤纹理|skin retouching', '高低频|频率分离|分开修|frequency separation',
  '双重曝光|二重曝光|多重曝光|叠影|重曝|double exposure', '剪影|轮廓|silhouette',
  '雾气|晨雾|有雾|雾霭|雾中|fog|mist', '树林|森林|林子|林间|forest',
  '老照片|老旧|老相片|旧相片|旧照|老相纸|银盐|vintage photo', '褪色|掉色|色彩还原|faded',
  '贴合|贴标|贴字|贴纸|贴金|贴上|wrap',
  '金箔|金色|烫金|鎏金|金属金|gold foil', '标签|商标|logo|label',
  '长虹玻璃|压花玻璃|竖纹玻璃|条纹玻璃|竖玻璃|条形玻璃|fluted glass|ribbed glass|reeded glass',
  '焦散|池底波纹|水光|水波纹|池水|游泳池|水底光斑|水面波光|caustics', '泳池|池水|游泳池|池底|水底|水下',
  '棚拍|柔光箱|柔光带|补光|softbox', '循环|无缝|反复|不停|loop|looping',
  '圆环|环形|圆周|一圈|圆圈|圆形|circle|circular', '旋转|转动|转圈|环绕|不停转|rotate|rotation|spin',
  '棱镜|色散|色差|rgb分离|chromatic aberration', '字符画|字符|ascii|字符拼图|ascii art',
  '绿色终端|磷光|绿磷|老显示器|crt|phosphor', '水彩|watercolor|水彩画',
  '网格|方格|小方块|格子|方块|棋盘格|grid', '干笔|干刷|干画|dry brush',
  '水粉|gouache', '纸艺|纸雕|剪纸|立体纸|paper cut|papercraft|papercut', '微距|macro',
  '原片|原图|原照|原照片|参考照片|上传照片|原始照片|original photo', '小人|小人儿|小娃娃|mini figures',
  '插画|插图|绘本|illustration', '涂鸦|画上|手绘|涂画|doodle', '立体|立起来|长出来|立起|3d|pop up',
  '微缩|迷你城市|微型|沙盘|diorama|miniature', '黏土|粘土|橡皮泥|clay',
  '等距|等轴测|轴测|等角|45度|isometric', '玩偶|手办|公仔|人偶|娃娃|figurine|toy',
  '拍立得|宝丽来|即时成像|polaroid|instant photo', '泡壳|吸塑|透明包装|blister',
  '撕纸|撕开|撕裂|torn paper', '卷起|卷边|卷纸|翻卷|纸卷|page curl',
  '对比度|颜色对比|色彩对比|contrast', '无障碍|可访问性|a11y|accessibility',
  '动效性能|动画性能|动画卡顿|motion performance', '宣传片|发布片|产品视频|launch film|promo',
  '减少动画|减少运动|减少动态|减弱动态|减弱动画|reduced motion|prefers-reduced-motion',
  '字距|字间距|字间|字距微调|kerning|tracking', '基线|基准线|baseline', '中日韩|中日英|cjk',
  '响应式|流式|自适应|responsive|fluid', '字号|字阶|字体大小|font size|type scale',
  '截图|参考图|屏幕截图|screenshot|reference image', '图片转代码|截图转代码|图像转代码|screenshot to code|image to code',
  '校验|验证|错误提示|报错提示|validation', '行内|就地|内联|inline',
  '审查|审阅|评审|review', '代码改动|代码更改|补丁|差异高亮|diff|patch',
  '仪表板|仪表盘|驾驶舱|看板|dashboard', '令牌|变量|设计参数|token|tokens',
].map(row => row.split('|'))

export const wordPattern = /[\p{Script=Han}]+|[a-z]+[a-z0-9]*|[0-9]+(?:\.[0-9]+)?[a-z]*/gu

export function includesTerm(text, term) {
  if (!/^[a-z0-9]|[a-z0-9]$/.test(term)) return text.includes(term)
  for (let i = text.indexOf(term); i >= 0; i = text.indexOf(term, i + 1)) {
    if (!/[a-z0-9]/.test(text[i-1] || '') && !/[a-z0-9]/.test(text[i+term.length] || '')) return true
  }
  return false
}

const categories = {
  ppt: /演示文稿|演示稿|幻灯片|演示页|答辩|幻灯|投影片|\b(?:pptx?|powerpoint|keynote|slides?|presentations?)\b/iu,
  graphics: /抠图|磨皮|修图|相片处理|图像处理|图片处理|调色|修图教程|图片修复|照片修复|修补|可调参数|调参数|\b(?:photo\s?shop|after\s?effects|ps[dt]?|ae)\b/iu,
  science: /数据可视化|数据图表|信息图表|图表|科研绘图|统计图|作图|\b(?:chart[s]?|data\s?viz|plots?)\b/iu,
  design: /规范|设计文档|设计规范|技能|设计规则|\b(?:skills?(?:\.md)?|design\.md|design system)\b/iu,
  image: /生成一张|图生图|文生图|生图|咒语|出图提示|生成图片|图片生成|生成词|生成提示词|绘图提示词|\bimage prompts?\b/iu,
}
const techniques = new Set(alternatives.flat())
const withGlobal = re => new RegExp(re.source,'giu')
const rights = /免费|不花钱|不收费|零成本|可商用|商业使用|商用|开源|源代码|源码|能改代码|\bfree\b|no[- ]cost|open[- ]source|source[- ]?code|commercial(?:\s+use)?/giu
const filler = /(?:把同一张|同一张|变成|保留原来|用一张|做一个|放在|画成|排成|给我看|改成|模板素材|做个|能看出|多少|麻烦|请帮忙|只想|怎么能|这样|帮忙|看起来|看上去|有没有|突出显示|不用手动|加上|加个|放到|想把|一张|让它|怎样|生成一个|我想|图片里面|调整为|帮我|给我|怎么[样能]?|如何|需要|想要|可不可以|有没有|有没|能不能|能否|想找|想做|想用|我要|找个|一个|一下|一份|哪种|什么|推荐|可以|适合|能够|做成|作为|哪里|请问|支持|案例|效果|教学|教程|提示词|资源|方法|最好是|风格|这种|那些|那个|保留|使用|展示|编排一下|直接|处理一下|让我|需要用到|图表|可编辑|\b(?:the|a|an|and|from|with|for|in|by|at|to|of|or|on|my|show|find|want|make|please|how|me|into|i|like|some|style|editable|example|prompts?|agent)\b)/giu

// Preserve content on both sides of function words. Stripping individual
// characters inside nouns can lose an entire object, for instance 智能 or 行为.
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', { granularity:'word' }) : null
const particle = /(?:的话|这里|那里|里面|那个|这些|这类|这张|我想|[的了把让我你它将给很在着和但么也请嘛呢])/gu
const smallCue = /^(?:字|框|柱|画|线|山|浪|云|花|鸟|猫|狗|树|桥|窗|图|瓶|灯|车|书|船|旗|雪|钟|金|杯|雨|鹿|马|鞋|门|墙)$/u
const gestures = [
  [/字(?:母|体|幕|形)?(?:自己|在|一直|慢慢|不停)?转|转(?:圈)?的字/u, '旋转'],
  [/字(?:里|内|中|形内|形中|里面)|透过[大小]?(?:字|文字)|字[^,，]{0,6}看见(?:图|照片)/u, '镂空'],
  [/(?:一层层|一层一层|好几层|分好几层)/u, '分层'],
  [/(?:慢慢|逐个|一一|逐步|一步步|逐层)(?:显|出|冒|露|展示)/u, '按序揭开'],
  [/沿着|挪到|跟着|跑到|一路跑|跟读|移过去|左右移动/u, '移动'],
  [/歌曲|歌单|听.{0,4}歌|循环.{0,4}歌/u, '音乐'],
  [/(?:横向|横着|水平).{0,6}(?:一整条|一条|整条)/u, '水平带'],
  [/收了|收上来|发出去|回收了/u, '回收'],
  [/字(?:幕|体|形|母)?里|字.*转.*(?:图片|照片)/u, '文字'],
  [/(?:反光|灰尘|皱|划痕|刮痕|脏点|折痕).{0,5}(?:去掉|消除|抹掉|修掉|消掉|修复)|(?:去掉|擦掉|修掉|消掉|去除)[^,]{0,10}(?:反光|灰尘|皱|划痕|刮痕|脏点|折痕)/u, '修复'],
  [/(?:像|做|变成|加上|改成).{0,7}(?:素描|版画|剪纸|水墨|油画|水彩|彩铅|蜡笔)|上(?:面|方|半).*(?:下半|下面|下方)/u, '上半 下半'],
]

function terms(text, source) {
  const words = new Set(), expanded = [], main = new Set()
  // Retain character fragments as a fallback for novel technical words.
  // Do not give every overlapping bigram as much weight as the full noun.
  if (segmenter) for (const part of segmenter.segment(text)) {
    if (part.isWordLike) main.add(part.segment)
  }
  const hints = gestures.filter(([re]) => re.test(text)).map(([, hint]) => hint).join(' ')
  const pieces = text.replace(particle,' ').match(wordPattern) || []
  for (const part of pieces) {
    if (part.length < 2 && text !== part && !/[\d%]/u.test(part) && !smallCue.test(part)) continue
    if (!/\p{Script=Han}/u.test(part) || part.length <= 2) words.add(part)
    else {
      if (part.length <= 10) words.add(part)
      for (let n = 2; n <= 4; n++) for (let i = 0; i <= part.length - n; i++) words.add(part.slice(i, i + n))
    }
  }
  const contextual = [source, text, hints].join(' ')
  const used = new Set()
  for (const group of alternatives) {
    const trigger = group.find(term => includesTerm(contextual, term))
    if (!trigger || used.has(trigger)) continue
    expanded.push(group)
    used.add(trigger)
  }
  const direct = new Set(expanded.flat().filter(t => words.has(t)))
  return { words: [...words], expanded, direct, main, hints: hints ? [...new Set(hints.split(' '))] : [] }
}

const exclude = /(?:(?<!分|区|类|性|差|识|辨|特|个|告|级|组|鉴)别(?!的|人|家|样|处|名|称|致|扭|针|墅|离|于|忘)(?:再)?(?:给我|给|做|用|来)?|不要(?:再)?(?:给我|给|做|用|来)?|不想(?:要|做|用)?|不含|不带|不能(?:有|带|出现|包含|用)|禁止|排除|去掉(?:所有)?|不需要|不用|不看|不考虑|不包括|除了|\b(?:no|without|exclude|excluding|except|not(?!\s+just))\b)\s*([^,，;；。!？?\n]{1,32}?)(?=只(?:要|看|留)|但是|改成|换成|而是|[，,;；。!？?\n]|$)/giu
const animated = /动画|转场|过渡动画|动效|动态预览|动态效果|动图|平滑|翻页|滚轮|\b(?:morph|animated|motion|animation|transition)\b/u
const still = /静态|单页|静止|只要排版|不动的|\bstatic\b/u

// The defect is the same word in both "add grain" and "remove grain".
// Keep the direction separate so related effects cannot undo a repair.
const artifacts = /摩尔纹|莫尔纹|反光|眩光|炫光|漏光|镜头光斑|彩边|色差|绿边|绿光|紫边|噪点|折痕|褶皱|划痕|霉斑|灰尘|杂物|水渍|暗角|雾霾|倒影|\b(?:glare|reflections?|moire|moiré|noise|grain|scratches|wrinkles|light leak)\b/u
export function repairDirection(input) {
  if (!artifacts.test(input)) return 0
  if (/去掉|去除|消除|擦除|抹掉|除掉|消掉|清除|修复|修补|恢复|修掉|除尘|消光|去噪|降噪|净化|去紫边|去绿边|矫正|校正|\b(?:remov(?:e|al)|correct|fix|repair|reduce|denoise|deglare)\b/u.test(input)) return -1
  if (/制作|模拟|生成|制造|加点|做出|故意|叠上|加上|添加|加一点|增强|\b(?:add|apply|increase|simulate|create)\b/u.test(input)) return 1
  return 0
}

// Quoted text and explicitly depicted objects are constraints. A matching
// format (poster, prompt, etc.) cannot substitute for the object itself.
function depictedSubjects(text) {
  const subjects=[]
  const push=(value,quoted=false)=>{
    const group=quoted?[value]:alternatives.find(options=>options.includes(value))||[value]
    if(!subjects.some(row=>row.includes(value)))subjects.push(group)
  }
  const object=/(?:(?:画面|图案|图片|照片|海报|封面|图|背景)(?:里|中|上)(?:要|得|需要|必须)?有|(?<!腰|领|丝|皮|宽|热|飘)带有?|包含|印有|印着|画着|画(?:了)?(?:一|两|几)?(?:只|匹|头|条|朵|棵|艘|辆|座|枚|把)|(?:主角|主体|主视觉)(?:是|为|用)|以(?=.{1,12}为(?:主角|主体|主视觉)))(?:\s*[一两几\d]?[只匹头条朵棵艘辆座把个枚]?)?\s*([a-z0-9 \p{Script=Han}]{1,18}?)(?=的|为(?:主体|主角|主视觉)|[，,。;；、]|$)/giu
  for(const part of text.split(/[，,。;；！？!?]/u)){
    if(/最好|偏向|优先|随意|不强求|如果|可选|更好|\bprefer\w*|optional/iu.test(part))continue
    for(const match of part.matchAll(/(?:“([^”]{1,36})”|「([^」]{1,36})」|"([^"]{1,36})")/gu))push(match[1]||match[2]||match[3],true)
    const instances=[...part.replace(/(?:生图|生成图片|绘图|图像)?(?:提示词|咒语)$/iu,'').matchAll(object)]
    for(const hit of instances){
      if(!hit[1].trim()||/(?:不要|没有|不含|别|去掉|移除|去除|不|无)\s*$/u.test(part.slice(0,hit.index)))continue
      const literal=hit[1].trim().replace(/^(?:一个|一张|一组|几张|几只|一些|一幅|一只|有|一位|带)/u,'')
      const pieces=segmenter?[...segmenter.segment(literal)].filter(s=>s.isWordLike).map(s=>s.segment):[literal]
      const keys=pieces.filter(k=>k.length>=2||smallCue.test(k))
        .filter(k=>!/^(?:参考|人物|使用|组成|好看|不同|风格|感觉|视觉|设计|画面|效果|构图|颜色|配色|照片|样式|带有|显示|突出|排版|方便|能够|左边|右边|里面|背景|生图|原图|有点|看起来|原来|海报|图像|细节|图片|保存|展示|出现|那种|外观|一个|多个|高级|原始|内容|最好|明显|正面|清晰|漂亮|逼真|丰富|场景|创意|动画|生成|所有)$/u.test(k))
      if(keys.length&&keys.length<=4)push(keys[0])
    }
    const english=part.match(/\b(?:depicting|featuring|showing|including|with)\s+(?:an? |the )?([a-z0-9-]{3,32})(?=\s+(?:in|on|as|and|at|inside|by|over|under|near|next|behind|facing|against|from|to|of)\b|$)/iu)
    if(english&&!/\b(?:not|without)\b/i.test(part))push(english[1])
  }
  return subjects
}

const serviceRequest = /(?:多少钱|几块钱|客服电话|保修电话|(?:昨天|今天|明天|后天).{0,12}(?:天气|降雨|下雨|气温)|今日.{1,12}(?:价格|行情)|(?:电话|联系方式)$|(?:我要|帮我|可以)?预约.{0,12}(?:车票|火车|航班|票)|怎么(?:预约|报销|购买|退款|退货|付款|维修)|在线下单|附近.*(?:银行|餐厅|医院))/u
const referenceContext = /页面|网页|网站|界面|设计|排版|展示|可视化|数据|图片|海报|插画|截图|教程|广告|布局|原型|模板|示例|控件|表单|组件|按钮|幻灯片|演示稿|文案|镜头|字样/u
const placement = /(?:顶|中|底|尾|首|末|左|右|上|下)(?:部|角|栏|方|面|边|侧|行|页|区).{0,18}(?:放|排|留|写|标|显示|添加|填|插入|突出)|(?:放|排|留|写|标|显示|添加|填|插入|突出).{0,18}(?:角落|位置|一行|一页|一栏|空白|留白)/u

// A service request is outside the catalog. A field label, quoted copy
// or instructions for placing it inside an example are still design work.
function unrelatedService(text, preferred, quote) {
  return !quote && !preferred.length && serviceRequest.test(text) &&
    !referenceContext.test(text) && !placement.test(text)
}

export function resourceIntent(raw, chartStyles = true) {
  const query = normalize(raw)
  const quote = query.match(/^(?:“([^”]+)”|"([^"]+)"|「([^」]+)」)$/u)?.slice(1).find(Boolean)
  const requirements = queryRequirements(quote ? '' : query)
  const restricted = Object.values(requirements).some(Boolean)
  let text = restricted ? query.replace(rights, ' ') : query
  const except = []
  text = text.replace(exclude, (m, phrase) => {
    // Don't turn a repair goal such as "去掉反光" into an exclusion.
    if (/^去掉/.test(m) && !/^(?:动画|动效|文字|视频|动态|静态|[a-z]{2,})$/u.test(phrase.trim())) return m
    except.push(phrase.trim().replace(/(?:教程|案例|效果|风格|的)$/u,''))
    return ' '
  }).trim()
  const prohibited = except.join(' ')
  const rejected = new Set(Object.keys(categories).filter(key => categories[key].test(prohibited)))
  const rejectMovie = /\b(?:ae|after\s*effects)\b|动画|动效|视频/u.test(prohibited)
  const rejectPhoto = /\b(?:ps|photoshop)\b/u.test(prohibited)
  if (rejectMovie !== rejectPhoto || /\b(?:ps|ae|photoshop|after\s*effects)\b/u.test(text)) rejected.delete('graphics')
  const preferred = Object.keys(categories).filter(k => categories[k].test(text) && !rejected.has(k))
  // In requests for a Skill, issuer names still carry search information.
  const style = chartStyles && (!preferred.length || preferred.includes('science')) ? editionStyle(text) : null
  const explicit = preferred.length > 0
  if (!preferred.length) {
    if (/(?:文档|设计令牌|design tokens?|交互规范|规范文件|\bui ux\b|网站设计系统)/u.test(text)) preferred.push('design')
    else if (/提示词|咒语|生图|\bprompts?\b|生成一幅|生成上下|天气卡|微缩城市/u.test(text)) preferred.push('image')
    else if (/棚拍|精修|柔光|人像修饰|眼镜|头发|调肤|划痕|皮肤|毛孔|阳光.*光斑|照片.*拆成|布料|织物|褶皱|衣服|除尘|灰尘|刮痕|修掉|色差|镂出|蒙版|取景器|字.*转.*照片|冰块|布光|反光|套色|错版印刷|挤出字|datamosh|换景/u.test(text)) preferred.push('graphics')
    else if (/书籍封面|腰封|章节|翻页|演示时|演示表格|文献回顾|目录.*滑|表头|折扇|时间轴|讲解|讲.*时|按页|汇报|进度条|页脚|逐项推近|技术栈|页里|页上|折线.*框/u.test(text)) preferred.push('ppt')
    else if (/统计|流量图|流向|分布|气温|时距图|日历图|漏斗|转化率|听歌记录|租金|房租|波动|占比|工序|李克特|问卷.*选项|台阶图|阶梯面积|预算流向|箱线|柱形|小提琴|横坐标|气泡图|植物.*开花|建筑剖面|纵向剖面|过河|隔河|绕桥|地铁.*站|年轮|树干|准确率|阈值|取舍|热力图|热图|火山图|矩阵|评测.*数据|曲线图|有向弦|弦图|聚类|方阵|上画图|模型.*把握|\b(?:sankey|plot|violin|dendrogram|chart)\b/u.test(text)) preferred.push('science')
  }
  if (style && !preferred.includes('science') && !preferred.length) preferred.push('science')
  if (preferred.length === 0 && /提示词|\bprompts?\b/u.test(text) && !rejected.has('image')) preferred.push('image')
  let topic = style ? text.replace(withGlobal(style.pattern), '') : text
  for (const k of preferred) topic = topic.replace(withGlobal(categories[k]), term => techniques.has(term) ? term : ' ')
  // A still backdrop can be an input to a moving type or mask effect.
  const scene = text.replace(/(?:背景|底图|图片|照片|图像|相片|画面|底层|原图|主体|文字)(?:保持|完全|一直)?(?:固定不动|静止|不动)|(?:静止|不动的)(?:背景|照片|底图|相片|文字)/gu, ' ')
  const motion = rejectMovie || animated.test(prohibited) || still.test(scene) ? false
    : still.test(prohibited) || animated.test(scene) ? true : null
  const medium = /\b(?:ae|after\s*effects)\b/u.test(text) ? 'video'
    : /\b(?:ps|photoshop)\b/u.test(text) ? 'photo' : null
  const positive = topic.replace(/\beasy[ -]+ui\b/gu,'easyui').replace(filler, ' ').replace(/(?:式的|风的|^\s*风|^\s*式)/gu,' ').trim()
  // For negative clauses only use true equivalents. A network flow
  // diagram and a Sankey are related, but ruling out one needn't rule out both.
  const strictExclusions = [
    ['桑基','桑基图','桑吉','sankey'], ['弦图','有向弦带','chord diagram'],
    ['竖图','竖版','竖构图','竖幅','竖屏'], ['横图','横版','横构图','横幅','横屏'],
    ['方图','方形','正方形','1:1'], ['人像','肖像','portrait'], ['文字','排字','标题','字体','text','typography'],
  ]
  const negatives = except.filter(s => s.length > 1 && s.length <= 14 && !animated.test(s) && !still.test(s))
    .map(term => strictExclusions.find(a => a.includes(term)) || [term])
  return {
    query, quote, depicted:depictedSubjects(text), literal: normalize(text), key: compact(text), topic: positive, style: style?.title || '',
    requirements, restricted, motion, medium, repair: repairDirection(text),
    lettering: /(?:文字|字体|字样|字形|标题|大字|字幕|字母|排字|字(?:排|体|在|绕|转|做)|\b(?:type|text|letters|headline|title|lettering|typography)\b)/u.test(text),
    rejectPhoto, rejectMovie, rejected, negatives, preferred, explicit, ...terms(positive, topic),
    transactions: unrelatedService(text, preferred, quote),
    documentOnly: /\b(?:design\.md|skill\.md)\b/.test(text),
    studioOnly: /可调参数|调参数|在线调|可调节|能调节|可调的|可调试|在线试|实时调/u.test(text),
    beforeAfter: /(?:前后对比|原图对比|改前改后|原图和效果图|before\s*(?:and|\/|&)\s*after)/iu.test(text),
    emphasis: /(?:只要|只看|限定|仅限|仅搜)/u.test(text),
  }
}

// Only short-circuit a cross-channel request when the user chose a medium
// explicitly. A filtered tab is always authoritative.
export function resourceTarget(scope, raw) {
  const fallback = { scope, theme: '' }
  if (scope !== 'all' || !raw || /组件库|网站|网页组件|图鉴|\b(?:website|component|site)\b/iu.test(raw)) return fallback
  const intent = resourceIntent(raw)
  const [kind] = intent.preferred
  if (!kind || intent.preferred.length !== 1 || !intent.explicit || intent.quote) return fallback
  return ['image','design'].includes(kind) ? { scope: 'skills', theme: kind } : { scope: kind, theme: '' }
}
