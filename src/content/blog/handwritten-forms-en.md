---
lang: "en"
routeSlug: "handwritten-forms"
title: "Building a Dataset of Handwritten Forms in Python"
description: "How I turn JSON records and individual handwritten characters into realistic scans of Japanese forms, complete with ground truth for OCR, without using AI."
createdAt: 2026-12-13
draft: false
tags:
  - "python"
  - "ocr"
  - "poc"
authors:
  - "keitaro"
image: "../../assets/photos/handwritten-forms-pen.png"
stage: "budding"
---

Suppose you want to improve how accurately an optical character recognition (OCR) system or a vision-language model (VLM) extracts text from equipment checkout forms like these.

![Three handwritten equipment checkout forms](../../assets/photos/handwriting-forms-all.jpg)

You'll need a lot of examples. Real forms often contain personal information that takes time to redact. Filling out all those forms by hand sounds tedious, too.

Here's how I **build a dataset of handwritten forms without using AI**.

## Overview

I work backward from the data I want the model to extract.

1. Write down the expected output for each form. This is the ground truth.
2. Pick individual characters from existing handwriting datasets. Adjust each one to match the pen width and slant I've chosen for that form.
3. Place the characters and check marks on a blank form, then make the whole page look like a scan.

![How 山田 花子 (Hanako Yamada) ends up in the name field](../../assets/photos/handwriting-name-flow.png)

Let's walk through an example.

## Start with the ground truth

I save the expected output as JSON. Here are six fields from the first form above.

```json
{
  "氏名": "山田 花子",
  "フリガナ": "ヤマダ ハナコ",
  "団体名": "青葉写真部",
  "利用区分": "屋外",
  "使用目的": "夏祭りの記録撮影",
  "備品名": "デジタルカメラ"
}
```

In order, the fields give the borrower's name, its phonetic spelling, the group name, where the equipment will be used, what it will be used for, and the item being borrowed. Here, Hanako Yamada from the Aoba Photography Club wants to borrow a digital camera to photograph a summer festival outdoors.

## Choose a handwriting dataset

Next, I need images of individual handwritten characters. The right dataset depends on what I want to write.

| Characters | Dataset |
| --- | --- |
| Digits | [MNIST](https://keras.io/api/datasets/mnist/) |
| Latin letters and digits | The ByClass split of [EMNIST](https://www.nist.gov/itl/products-and-services/emnist-dataset) |
| Japanese text, including kanji and kana | ETL9G, ETL8G, ETL1, and other sets in the [ETL Character Database](https://etlcdb.db.aist.go.jp/) |

### What's in the datasets?

[EMNIST ByClass](https://www.nist.gov/itl/products-and-services/emnist-dataset), for example, has 62 classes covering digits and uppercase and lowercase letters.

![Samples from the EMNIST ByClass test set](../../assets/photos/handwriting-emnist.png)

For Japanese handwriting, I used the [ETL Character Database](https://etlcdb.db.aist.go.jp/) from Japan's National Institute of Advanced Industrial Science and Technology (AIST).

![Samples from the ETL8 Character Database](../../assets/photos/handwriting-etl.png)

## Keep several versions of each character

The date 8月8日 (August 8) contains two eights. If I paste the same image twice, the result looks odd. When you write the same digit twice by hand, its shape changes a little each time.

I keep several samples of each character and pick one at random every time I need it. Here are two eights from MNIST.

![Two handwritten eights from MNIST](../../assets/photos/handwriting-eights.png)

## Make the form look like one person filled it out

With ETL, I used information about the sheets on which the handwriting was collected to give preference to characters from the same group. One group might still be missing some characters I need, so I also adjust the stroke width and slant.

### Match the stroke widths

![Two eights from MNIST (top) and the same eights retraced with a single pen width (bottom).](../../assets/photos/handwriting-same-pen.png)

The eight on the right has much thicker strokes. If I shrink the image to make the strokes thinner, the whole digit gets smaller too.

Instead, I **find the centerline of each stroke and trace it again with the same pen width**.

#### How do you find the centerline?

![Steps for extracting the centerline of a stroke](../../assets/photos/handwriting-thinning.png)

First I split the grayscale image into two groups of pixels, ink and background. This is called **binarization**.

Then I peel away pixels from the edges of the ink, a little at a time.

If I remove pixels at the same rate everywhere, the narrow parts of a stroke will break before the wide parts are thin enough. So how do I know when to stop?

![The eight neighbors of each orange pixel help determine whether removing it would break the stroke.](../../assets/photos/handwriting-pixels.png)

On the left, the top row still connects the two sides if I remove the orange pixel. In the middle, removing it would break the vertical line. On the right, the orange pixel is the tip of the stroke. Repeatedly removing pixels there would make the stroke shorter and shorter.

Of the three orange pixels, only the one on the left is a candidate for removal.

I repeat this process until there are no more pixels I can remove. Narrowing strokes while keeping them connected is called **thinning**.

#### Retrace the strokes at a consistent width

Let's make the vertical line from the previous example three pixels wide.

Thinning left us with a centerline one pixel wide. All we have to do is fill in one pixel on either side.

![How the distance from the centerline determines the width of the redrawn stroke](../../assets/photos/handwriting-distance.png)

### Adjust the slant and position

It looks strange if **the slant changes dramatically from one field to the next**. But if every character sits at exactly the same angle on a perfectly straight baseline, the text looks printed.

I choose a starting angle for the whole form, then **add a little random variation to each character**.

For example, if the handwriting leans 5° to the right, I vary each character's angle by up to 3° in either direction. I also shift each character a few pixels horizontally and vertically.

### Simulate pen pressure and gaps in the ink

To see how much more natural I could make the writing look, I tried a few effects on the same name, 山田 花子.

![I exaggerated the effects to make them easier to compare.](../../assets/photos/handwriting-pen-effects.png)

Earlier, I filled in pixels up to a fixed distance from the centerline. This time I varied that distance along the stroke. Abrupt changes in width between neighboring pixels give the stroke jagged edges, so I smoothed the random values before applying them.

## Fill in the form

Now that the characters are ready, I can fill out the checkout form using the original JSON.

```json
{
  "氏名": "山田 花子",
  "フリガナ": "ヤマダ ハナコ",
  "団体名": "青葉写真部",
  "利用区分": "屋外",
  "使用目的": "夏祭りの記録撮影",
  "備品名": "デジタルカメラ"
}
```

![The location and purpose fields before and after filling them in](../../assets/photos/handwriting-entries.png)

I want to write 夏祭りの記録撮影 (“photographing the summer festival”) in the 使用目的 (“purpose”) field. The JSON gives me the field name and the text, but where on the page should the text go?

I specify where to place the first character, 夏, and how far apart to space the characters. Here I place the center of 祭 70 pixels to the right of the center of 夏, then り another 70 pixels to the right. I give each character a small offset from its assigned position.

With that layout in place, I can change just two values in the JSON to 館内 (“indoors”) and 合唱発表会 (“choral recital”). The check mark moves to a different box and the text changes, just as you see on the second form.

## Make the page look like a scan

From here on, I apply the effects to **the entire page after filling it in**.

### Lower the resolution

Let's compare the same phrase, 夏祭りの記録撮影, at 200 and 100 dpi.

![The same text at 200 dpi above and 100 dpi below](../../assets/photos/handwriting-kanji-dpi.png)

At 200 dpi, one inch of paper spans 200 pixels. At 100 dpi, the same inch spans 100 pixels, so the image has half as many pixels along each axis.

That means a block of four pixels, two across and two down, now has to fit into a single pixel. If the block contains both a black stroke and a white gap, averaging them gives us gray.

For the checkout forms, I also blur the edges slightly before shrinking the image by blending the brightness of neighboring pixels.

### Add paper grain

![Only the paper grain changes. From left to right, no noise, noise with a standard deviation of 4, and noise with a standard deviation of 15.](../../assets/photos/handwriting-kanji-paper.png)

Look at the white spaces inside 田, the second character in 山田. On the left they're uniformly white. On the right you can see a fine grain.

Darkening every pixel by the same amount would give me a flat gray. Instead, I vary the brightness of each pixel at random. For example, take three pixels with a brightness of 240. Adding −12, +6, and −3 gives us 228, 246, and 237. Even the blank parts of the page now have some texture.

I used Gaussian noise, so values near zero are the most common. The numbers 4 and 15 in the figure are standard deviations. Roughly 70% of the adjustments fall within ±4 and ±15, respectively. The wider range on the right gives the paper a grainier appearance.

### Add dark specks

Ever noticed tiny dark dots in the blank areas of a scanned document?

![The probability of adding a speck to each pixel in the name field is 0.2% in the top image and 1% in the bottom image.](../../assets/photos/handwriting-kanji-dots.png)

I randomly select pixels and set their brightness to a value between 0 and 80. On a scale where 0 is pure black and 255 is pure white, those pixels are quite dark.

On average, that's two specks per 1,000 pixels in the top image and ten in the bottom one. Identical specks look artificial, so I expand about 30% of them to two pixels by two pixels.

I add the specks **after lowering the resolution**. Otherwise, they'd blend into the surrounding white paper and fade as the image shrinks, just like the horizontal strokes in 撮 in the earlier example.

### Vary handwriting and scan quality independently

Here's what happens when I put these steps together.

![The same applicant details in a grid. Handwriting gets less tidy down the rows, and scan quality changes across the columns.](../../assets/photos/handwriting-style-and-scan.png)

Three levels of handwriting neatness and three levels of scan quality give me **nine images from a single ground-truth record**.

## Wrapping up

If I need 100 checkout forms, I can now make them without filling out all 100 by hand.

The original JSON already contains the ground truth. That saves me from reading through 100 images and typing everything back in. Once I save each image alongside its JSON file, I have a dataset of handwritten forms.

Here are the three forms from the beginning, one at a time. Compare the handwriting in the name fields, the digits in the dates, and the blank space in the staff section at the bottom of each page.

![Hanako Yamada of the Aoba Photography Club borrows a camera. I kept the character heights consistent and used 170 dpi.](../../assets/photos/handwriting-form-camera.jpg)

![Kenta Kawakami of the Kitamachi Music Society borrows a microphone. I used a thicker pen and more paper grain at 100 dpi.](../../assets/photos/handwriting-form-audio.jpg)

![Misaki Mori of the Midorino Children's Club borrows a projector. I used smaller characters and added more specks while keeping the resolution at 100 dpi.](../../assets/photos/handwriting-form-projector.jpg)

:::toggle[Research on handwriting generation and datasets used here]

In [their study of Japanese handwriting recognition](https://web.tuat.ac.jp/~nakagawa/pub/2018/pdf/207_ICFHR2018_NAM_End-to-end_Japanese_Offline_Handwriting_Recognition.pdf#page=3), Ly and colleagues applied transformations to individual characters and then to entire lines of text. [DocDjinn](https://arxiv.org/html/2602.21824v1) uses a diffusion model to generate handwriting from a specified text and writing style.

For the digits on the three checkout forms, I used the EMNIST ByClass test set. For the handwritten kanji and kana in the examples, I used [Klee One](https://github.com/google/fonts/tree/main/ofl/kleeone), [Yomogi](https://github.com/google/fonts/tree/main/ofl/yomogi), and [Zen Kurenaido](https://github.com/google/fonts/tree/main/ofl/zenkurenaido), in that order. I used [Zen Kaku Gothic New](https://github.com/google/fonts/tree/main/ofl/zenkakugothicnew) for the printed labels.

The eights and the thinning example use [MNIST](https://www.tensorflow.org/datasets/catalog/mnist) by Yann LeCun, Corinna Cortes, and Christopher J. C. Burges. The Japanese character data I used in my implementation came from the Electrotechnical Laboratory and the Japanese Technical Committee for Optical Character Recognition, *ETL Character Database*, 1973–1984. For EMNIST, see Cohen et al. (2017), [EMNIST: an extension of MNIST to handwritten letters](https://arxiv.org/abs/1702.05373).

:::
