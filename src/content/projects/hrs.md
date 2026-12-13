---
title: "HRS — ホテル予約システム"
image: "../../assets/photos/hrs-home.webp"
imageAlt: "HRSのトップ画面。ホテルの写真に「お部屋を探す」「予約を確認する」のボタンが重なり、その下に予約・チェックイン・チェックアウトの利用手順が並ぶ。"
description: "大学の課題として、3人でホテル予約システムを3週間かけて開発しました。私は予約フローとAPIの共通化、Vitestを使った自動テストを担当しました。"
fromDate: "2026-06"
toDate: "2026-07"
code: "https://github.com/97kuek/HRS"
url: "https://hrs-ruddy.vercel.app"
urlLabel: "学習用デモ"
types:
  - "coursework"
  - "product"
programmingLanguages:
  - "TypeScript"
skills:
  - "TypeScript"
  - "Next.js"
  - "React"
  - "Prisma"
  - "PostgreSQL"
  - "Vitest"
  - "Vercel"
  - "UML"
selected: true
---

## 概要

利用者が予約からチェックアウトまで自分で進められるWebアプリです。授業の課題は、UMLでオブジェクト指向分析・設計を行い、その設計どおりに実装することでした。

## 機能

| 機能 | 内容 |
| --- | --- |
| 予約 | 日程・客室・宿泊者情報を入力して予約 |
| 予約確認 | 予約番号と代表者氏名で予約内容を照会 |
| キャンセル | 予約番号と代表者氏名で予約を取り消し |
| チェックイン | 予約情報を照合し、部屋を割り当て |
| チェックアウト | 料金と支払い方法を確認して宿泊を完了 |
| メール通知 | 予約・キャンセル・前日・チェックアウト時に送信 |

チェックイン前日の通知は、Vercel Cron Jobで毎日9:00 JSTに実行しています。

## 技術構成

アプリケーションはNext.js App RouterとReact、APIはRoute Handlers、データアクセスはPrisma、
データベースはPostgreSQL（NeonまたはDocker）という構成です。
メール送信はResend、テストはVitest、デプロイはVercelとNeonを使っています。

## 私の担当

3人で開発した中で、私は[予約フローとAPIの共通化](https://github.com/97kuek/HRS/pull/96)と、[Vitestを使った自動テストの整備](https://github.com/97kuek/HRS/pull/82)を担当しました。

予約照会、チェックイン、キャンセルでは、どの画面でも予約番号と代表者氏名を入力します。入力処理を画面ごとに持つと、仕様を変えるたびに3か所の修正が必要です。そこで入力と照合に使う処理をReactのカスタムフックにまとめ、画面とAPIの間でやり取りするデータの型も共通にしました。

テストでは、予約番号と代表者氏名を組み合わせて照合するという仕様を、実装を変えたあとも確認できるようにしました。
