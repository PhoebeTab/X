import STORY from "./demo04-story.txt?raw";
import type { Inputs04 } from "./prompts04";

export const DEMO_STORY_04 = STORY.trim();

export function parseStory04(text: string) {
  const pick = (label: string, next: string[]) => {
    const start = text.indexOf("【" + label + "】");
    if (start < 0) return "";
    let from = start + label.length + 2;
    let end = text.length;
    for (const n of next) {
      const k = text.indexOf("【" + n + "】", from);
      if (k >= 0 && k < end) end = k;
    }
    return text.slice(from, end).trim();
  };
  let title = pick("标题", ["封面文案", "标签", "正文"]);
  let cover = pick("封面文案", ["标签", "正文"]);
  let tags = pick("标签", ["正文"]);
  let body = pick("正文", ["本次改动", "修改说明", "查重", "故事记录"]);
  if (!body) {
    // 没有标记时，把全文当正文
    body = text.trim();
  }
  if (!title) {
    const m = text.match(/^#\s*(.+)$/m);
    title = m ? m[1].trim() : "";
  }
  body = body.replace(/^（完）$/gm, "").trim();
  body = trimStoryTail04(body);
  title = title.split("\n")[0].replace(/^#+\s*/, "").replace(/\*\*/g, "").trim();
  cover = cover.replace(/\*\*/g, "").trim();
  return { title, cover, tags, body };
}

/** 正文后面模型常会补一段查重说明、修改说明或故事记录，这些不能排进卡片 */
export function trimStoryTail04(body: string): string {
  const lines = body.split("\n");
  const noteLine = (t: string) =>
    /^#{1,6}\s/.test(t) ||
    /^【[^】]*(查重|修改说明|改动|故事记录|自检|说明)[^】]*】/.test(t) ||
    /^(?:\*\*)?(?:近\s*5\s*篇)?查重(?:结果|说明)?(?:\*\*)?\s*[：:]?/.test(t) && t.length < 40 ||
    /(没有|未提供|缺少|无)历史(资料|记录)[^\n]{0,12}未完成查重/.test(t) && t.length < 160 ||
    /^未完成查重/.test(t) ||
    /^(?:\*\*)?(本篇|这一篇|本篇的)?故事记录/.test(t) ||
    /^(?:\*\*)?(实际)?修改说明/.test(t) ||
    /^（演示/.test(t) ||
    /^\(演示/.test(t);
  let cut = lines.length;
  for (let k = 0; k < lines.length; k++) {
    const t = lines[k].trim();
    if (!t) continue;
    if (/^[-*_]{3,}$/.test(t)) {
      const rest = lines.slice(k + 1).map((l) => l.trim()).filter(Boolean);
      if (!rest.length || rest.some((l) => noteLine(l) || /查重|修改说明|故事记录/.test(l))) {
        cut = k;
        break;
      }
      continue;
    }
    if (noteLine(t)) {
      cut = k;
      break;
    }
  }
  return lines.slice(0, cut).join("\n").replace(/\n\s*[-*_]{3,}\s*$/, "").trim();
}

export function demo04Step1(i: Inputs04) {
  const note = i.idea.trim()
    ? "\n\n（演示模式说明：演示样稿用的是「巷口照相馆」这个故事。关掉演示模式后，会按你填的脑洞「" + i.idea.trim() + "」来写。）"
    : "";
  const recent = i.recent.trim()
    ? "\n\n【查重】已对照你填的最近记录，核心机制、人物关系和谜底没有重复。"
    : "\n\n【查重】没有提供历史记录，未完成查重。";
  const more =
    i.count > 1
      ? "\n\n（这一批填了 " + i.count + " 篇。演示模式先展示第 1 篇，正式跑的时候会一篇一篇写完。）"
      : "";
  return DEMO_STORY_04 + recent + more + note;
}

export function demo04Step2() {
  return `独立读者审稿

1. 标题和封面文案
「巷口的照相馆，能洗出明天的照片」我会想点进去。照相馆、明天的照片，两个东西放在一起就有了疑问。封面文案也把异常说清楚了，而且没剧透。

2. 开头
第一段就交代了照相馆重新开门，第二段「每张背面都用铅笔写着日期，全是明天」让我真正进入故事。开头不错。

3. 中间有没有想跳过的地方
「第二天买鱼之前，我先去了一趟照相馆」这一段，老周解释规则的话稍微多了一点，比如「得是心里一直惦记着、嘴上又不肯说的事」。我更想看人物怎么做，不太想听规则。

4. 人物像不像真人
像。女儿嘴上说「行啊」，心里却把照片藏进笔记本；妈妈说「不用给我看了，你收着吧」，其实是不敢看。这些别扭都很真实。爸爸说「每次听到你妈的声音，我就挂了」，也符合一个不敢回家的人。

5. 规则清不清楚
基本清楚。照片拍的是明天，而且只显示心里惦记的事。有一处可以再顺一点：爸爸手里那张「日期是今天」的照片，和橱窗里「全是明天」的说法，最好交代一下是同一批照片。

6. 反转
爸爸出现在照相馆门口，我有点意外，但回头看，「那卷胶卷在抽屉里躺了五年」已经埋了线，不算硬转。

7. 结尾
结尾好。「记得回家吃饭」这句落得很轻，也把故事收回来了。

8. 愿不愿意点赞、收藏、转发
点赞：愿意，故事温暖，不煽情。
收藏：愿意，想留给喜欢家庭故事的朋友。
转发：可能会转给家里人。
继续看类似故事：愿意。

如果只能改三处：
一、「老周笑了笑，说，不是她送来的，是你送来的。」前后的规则解释可以缩短。
二、「照片里是我家的客厅……日期是今天。」补一句说明，免得和「全是明天」冲突。
三、「我一直以为她是忘了收。」后面可以加一个很小的动作，让女儿的反应更具体。

（演示模式的样稿。AI 模拟的是读者感受，不能代表真实读者一定会喜欢。）`;
}

export function demo04Step3(story: string, recent: string) {
  let base = story.trim() || DEMO_STORY_04;
  base = base.replace(/\n\n【查重】[\s\S]*$/, "").replace(/\n\n（这一批[\s\S]*$/, "").replace(/\n\n（演示模式说明[\s\S]*$/, "");
  base = base
    .replace(
      "他说，不是谁都能。得是心里一直惦记着、嘴上又不肯说的事，照片才肯显出来。你妈那卷胶卷在抽屉里放了五年，她天天擦抽屉，就是不送过来。",
      "他说，你妈那卷胶卷在抽屉里放了五年，她天天擦抽屉，就是不送过来。",
    )
    .replace("我一直以为她是忘了收。", "我一直以为她是忘了收。那天晚上，我起身去厨房倒水，看见她把那副多摆的碗筷擦了一遍，又放回原处。")
    .replace(
      "照片里是我家的客厅，我妈坐在沙发上，旁边坐着他，茶几上两杯茶，还有一盘鱼。日期是今天。",
      "照片里是我家的客厅，我妈坐在沙发上，旁边坐着他，茶几上两杯茶，还有一盘鱼。日期是今天。这张是昨天洗出来的，背面写的也是明天，只是那个明天，已经到了。",
    );
  const dup = recent.trim()
    ? "已对照你填的最近记录：核心异常机制、人物关系和谜底没有发现重复。标题句式和「巷口」「小店」类标题如果最近用过，可以换一种说法。"
    : "没有提供最近 5 篇记录，未完成查重。下次写作前，可以把最近 5 篇的记录贴进来。";
  return `${base}

【本次改动】
1. 老周解释规则的那段删掉一句，让规则通过人物的行动慢慢露出来。
2. 补了一句爸爸那张照片的日期：昨天洗出来时写的是明天，到了今天，那个明天已经到了。
3. 「我一直以为她是忘了收」后面加了一个小动作，让女儿看见妈妈其实一直惦记着。
保留了开头、父女在巷口见面的对话和结尾那句「记得回家吃饭」。

【近 5 篇查重】
${dup}

【这一篇的故事记录】
题材：都市奇幻、家庭关系
异常机制：巷口照相馆洗出的照片，拍的是明天
人物关系：女儿、母亲、离开五年的父亲
主要矛盾：父母当年吵架分开，双方都想和好却不敢开口
关键选择：女儿替妈妈把放了五年的胶卷送去洗
反转：照片背后的日期，让父亲终于敢回家
结尾：橱窗里出现女儿的照片，背面写着「记得回家吃饭」

（演示模式的样稿。）`;
}

export function demo04Step4(story: string) {
  let base = story.trim() || DEMO_STORY_04;
  base = base.replace(/\n\n【本次改动】[\s\S]*$/, "").replace(/\n\n【查重】[\s\S]*$/, "");
  const { title, body } = parseStory04(base);
  const paras = body.split("\n").map((p) => p.trim()).filter(Boolean);
  const total = [...body.replace(/[^\p{L}\p{N}]/gu, "")].length;
  let acc = 0;
  let cut = paras.length;
  for (let k = 0; k < paras.length; k++) {
    acc += [...paras[k].replace(/[^\p{L}\p{N}]/gu, "")].length;
    if (acc / total >= 0.66) {
      cut = k + 1;
      break;
    }
  }
  const free = paras.slice(0, cut);
  const freeCount = free.reduce((s, p) => s + [...p.replace(/[^\p{L}\p{N}]/gu, "")].length, 0);
  const ratio = total ? Math.round((freeCount / total) * 100) : 0;
  return `## 1. 免费试读正文

${free.join("\n")}

以上为免费试读。

照片背面写着今天的日期，你猜，站在照相馆门口的那个人，会不会跟她回家？欢迎在评论里说说你的猜想。

## 2. 完整小说正文

${title ? "《" + title + "》\n" : ""}${paras.join("\n")}

## 3. 字数和试读比例

全文字数：${total} 字（只数汉字、字母和数字）
免费试读字数：${freeCount} 字
实际试读比例：约 ${ratio}%

断点选在这里，是因为故事刚好停在一个人物即将出现、读者还不知道他是谁的地方。

## 商品图提示词

根据小说《${title || "巷口的照相馆，能洗出明天的照片"}》设计一张竖版商品图。画面是夜晚的老巷子，一家亮着暖黄色灯光的老照相馆，橱窗里摆着几张黑白照片，一个女孩站在橱窗前，手里拿着一张照片。构图有故事感，不要露出结局。
顶部小字：短篇小说
主标题：${title || "巷口的照相馆，能洗出明天的照片"}
画面中下部放一张半透明纸卡，写：全文约${total}字、已完结、包含完整正文及结局、TXT电子版、百度网盘下载、仅供个人阅读。
底部突出显示：完整故事
不添加二维码、网盘链接、提取码、联系方式、平台标志、水印或销量。文字在手机上缩小后仍要清晰。

如果不打算做个人售卖，这一段可以不用管。

（演示模式的样稿。）`;
}
