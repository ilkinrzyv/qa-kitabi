# Claude-a necə yazmaq lazımdır (az token, yüksək keyfiyyət)

Bu fayl sənin üçündür. Claude bu layihədə hər yeni sessiyada `CLAUDE.md` və `HANDOFF.md` fayllarını özü oxuyur. Ona görə qısa
yazmağın kifayətdir, keyfiyyət də aşağı düşmür.

## Ən vacib 5 qayda

1. **Bir sessiyada bir iş.** Yeni işə başlayanda yeni sessiya aç. Uzun söhbətdə hər yeni mesaj bütün köhnə yazışmanı yenidən
   oxutdurur, ən çox token də buna gedir. İş qaldığı yerdən `HANDOFF.md` ilə davam edir.
2. **İşi bir cümlə ilə, nəticəni də bir cümlə ilə de.** Nə lazımdır və nə vaxt «hazır» sayılır.
3. **Yeri göstər.** Fəsil, bölmə (məsələn, «8.4»), alət (məsələn, «Bug ovu», «Playwright məşqi») və ya ekran (ana səhifə, oxu ekranı).
4. **Seçim lazımdırsa, əvvəl variant istə.** «Əvvəl 3 variant ver, mən seçim». Cavabı nömrə ilə yaz: «2».
5. **Ümumi sözlərdən qaç:** «hər şeyi yoxla», «bütün kodu oxu», «yaxşılaşdır». Belə sorğu çox oxuma və çox token deməkdir.

## Hazır şablonlar

Yeni funksiya:
```
Yeni iş: <nə etmək>. Yer: <fəsil/alət/ekran>. Hazır sayılır: <nəticə>. Əvvəl qısa plan ver.
```

Səhv (bug):
```
Səhv: <harada> — <nə baş verir> — <hansı şərtdə>. Gözlənilən: <nə olmalı idi>. Düzəlt və test əlavə et.
```

Mətn:
```
<8.4> bölməsinin mətnini sadələşdir, terminlər qalsın. Yoxlama agenti lazım deyil. / Opus ilə yoxlat.
```

Dizayn (UI/UX):
```
UI/UX: <ana səhifə / oxu ekranı / məşq alətləri>. notes/ui-ux.md-ə bax. Əvvəl 2–3 variantı şəkil kimi göstər, seçəndən sonra et.
```

Davam:
```
Handoff-u oxu və <növbəti iş> ilə davam et.
```

## Model və düşünmə səviyyəsi (tətbiqin model menyusundan)

- Gündəlik kod, səhv düzəlişi, kiçik funksiya: **Opus, effort high**.
- Böyük dizayn, Playwright mühərriki, mürəkkəb məntiq: **Opus, effort xhigh**.
- Sadə mətn, siyahı, kiçik düzəliş: **Sonnet, effort medium** (ən ucuzu).
- Maksimum effort və «ultracode» (çox agent) yalnız çox böyük və riskli işdə lazımdır, çünki çox token yeyir.

## Faydalı əmrlər

- `/clear` — yeni işdən əvvəl söhbəti təmizləyir (və ya sadəcə yeni sessiya aç).
- `/compact` — uzun sessiyanı qısa xülasəyə çevirir, iş yarımçıq qalanda lazımdır.
- «Tam testləri işə sal» — ~15 dəqiqə çəkir. Adi halda Claude yalnız dəyişən hissənin testlərini işə salır, sonda isə bir dəfə hamısını.

## Nə avtomatik işləyir

| Fayl | Avtomatik? |
| --- | --- |
| `CLAUDE.md` | Bəli. Bu qovluqda açılan hər sessiyada özü oxunur. |
| `HANDOFF.md` | Bəli. `CLAUDE.md` onu özü ilə gətirir. Hər işin sonunda Claude onu yeniləyir. |
| Yaddaş (memory) | Bəli. Hər sessiyada özü oxunur. |
| `notes/*.md` | Lazım olanda. Claude yalnız işlədiyi sahənin qeydini oxuyur, qənaət də buradan gəlir. |
| `qa-ship` skill | Bəli. İş bitəndə Claude özü işə salır, sən də `/qa-ship` yaza bilərsən. |
| `build/run_checks.py` | Claude testləri onunla işə salır, nəticə qısa çıxır. |
| `.ignore` | Bəli. Axtarışda generasiya olunan nüsxələr görünmür. |
| Serena | Bəli, Claude tətbiqində qoşulu olduqca. `code` keçidi yalnız bu kompüterdədir: başqa yerdə `cmd /c mklink /J code build`. |
