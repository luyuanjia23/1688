# 泽谷精铺选品工作台

Next.js App Router、TypeScript、Tailwind CSS。启动后直接进入 1688 找款工作台。

```sh
npm ci
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)。使用 `npm run typecheck` 检查类型，使用 `npm run build` 构建。

## 体验流程

1. 在「采集初筛」运行模拟采集，将候选款送审。
2. 在「选款确认」查看分析，通过后进入「1688 找款」。首次询价由模板中的开关控制。
3. 查看询价记录，在比价中选定货源，再完成同款核对。
4. 确认售价，填写店铺和运营负责人后启动上新。

亚马逊、1688 和询价消息均为模拟数据。配置、完整对话和流程状态保存在当前浏览器。模拟规则和样本数据位于 `lib/workspace.ts`。
