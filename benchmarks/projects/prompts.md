# What the coding model received

Raw and enhanced inputs from the `f9029de` comparison. The drafts are in Turkish. Open either trial to see the full prompt the implementation model saw, including preserved drafts. Scores count required checks on the resulting **code**, not the wording. The controls at the end have no implementation score.

## hydrate

query · fast · [cases.json](cases.json)

**Original**

```text
TanStack Query’de cache’te zaten olan bir sorgu hydrate edilince yeni veri geliyor ama meta eski kalıyor. Sadece bu hatayı düzelt. Gelen kayıtta meta yoksa yereldekine dokunma.
```

<details>
<summary>Trial 1 · appended · raw 8/9 · enhanced 9/9</summary>

```text
TanStack Query’de cache’te zaten olan bir sorgu hydrate edilince yeni veri geliyor ama meta eski kalıyor. Sadece bu hatayı düzelt. Gelen kayıtta meta yoksa yereldekine dokunma.

`hydrate`, var olan sorguya yeni veriyi yazdığında `setState` sırasında gözlemcilere ve `QueryCache` dinleyicilerine bildirim gidiyor. Bu bildirimleri alan ilk dinleyici `query.meta` üzerinden yeni veriyle birlikte yeni meta'yı görmeli. Yeni veri ile eski meta'nın bir arada göründüğü bir an olmamalı. Meta'yı güncellemek sorgunun diğer seçeneklerini sıfırlamamalı veya kaybettirmemeli. Veri daha yeni olmadığı için hydrate atlandığında meta da değişmemeli.

Kontrol: `packages/query-core` içinde `test:lib`, `test:types` ve `test:eslint` geçmeli. Yeni test ekleme, buna regresyon testi de dahil. Sadece bu değişiklik yüzünden bozulan testleri düzelt. Normalde gerekse bile smoke run yapma.
```

**Raw miss:** subscriber sees fresh metadata on data update
</details>

<details>
<summary>Trial 2 · appended · raw 9/9 · enhanced 9/9</summary>

```text
TanStack Query’de cache’te zaten olan bir sorgu hydrate edilince yeni veri geliyor ama meta eski kalıyor. Sadece bu hatayı düzelt. Gelen kayıtta meta yoksa yereldekine dokunma.

- Meta, verinin güncellendiği hidrasyonla birlikte güncellenmeli. Cache'teki veri daha yeni olduğu için yeni veri uygulanmıyorsa meta da değişmemeli.
- `query.setState` dispatch ederek observer'ları ve cache dinleyicilerini tetikliyor. Bu bildirimi alan ilk dinleyici yeni veriyle birlikte yeni meta'yı görmeli. Yeni veriyi eski meta ile görmemeli.
- `setOptions` seçenekleri birleştirmiyor, `#defaultOptions` ile yeniden kuruyor. Meta değiştirilirken sorgunun mevcut diğer seçenekleri korunmalı. Örneğin `queryFn` ve `gcTime` kaybolmamalı.
- Kontroller: `query-core` paketinin mevcut testleri ve type check'i geçmeli. Yeni test yazma, sadece bu değişikliğin bozduğu testleri düzelt. Normalde gerekse bile smoke run yapma.
```

</details>

## filters

query · full · [cases.json](cases.json)

**Original**

```text
TanStack Query’de sorguları ve mutation’ları iç içe meta alanlarına göre de filtreleyebilmek istiyorum. Örneğin sadece {tenant: {id: 7}} vermem yeterli olsun. Hem tipli API’de hem kullanım kılavuzunda desteklensin.
```

<details>
<summary>Trial 1 · appended · raw 10/11 · enhanced 11/11</summary>

```text
TanStack Query’de sorguları ve mutation’ları iç içe meta alanlarına göre de filtreleyebilmek istiyorum. Örneğin sadece {tenant: {id: 7}} vermem yeterli olsun. Hem tipli API’de hem kullanım kılavuzunda desteklensin.

- Kısmi ve iç içe eşleşme olsun: `{tenant: {id: 7}}` filtresi `meta: {tenant: {id: 7, name: 'x'}, other: 1}` olan sorguyla eşleşmeli. `{tenant: {id: 8}}` ile ya da `meta` alanı hiç olmayan sorgu/mutation ile eşleşmemeli. Meta filtresi `queryKey`/`mutationKey`, `exact`, `type`, `stale`, `fetchStatus`, `status` ve `predicate` ile VE mantığıyla birleşmeli. Meta filtresi verilmediğinde mevcut davranış hiç değişmemeli.
- Hem `QueryFilters` hem `MutationFilters` desteklesin (`packages/query-core/src/utils.ts`, `matchQuery` / `matchMutation`). Böylece `invalidateQueries`, `useIsFetching`, `useMutationState` gibi bu filtreleri kullanan bütün API'ler bu özelliği ortak yoldan alsın. Vue'deki `MaybeRefDeep` sarmalayıcıları da (`vue-query/src/useIsFetching.ts`, `useMutationState.ts`) ref içinde verilen meta filtresiyle çalışmalı.
- Tipler `Register` ile kaydedilmiş `QueryMeta` / `MutationMeta` tiplerinden türesin. Kayıtlı meta tipinin derin kısmi alt kümesi kabul edilmeli, olmayan bir anahtar ya da yanlış tipte bir değer tip hatası vermeli. Kayıt yoksa serbest bir nesne kabul edilmeli.
- Kılavuzu `docs/framework/react/guides/filters.md` içinde hem query hem mutation filtreleri için güncelle. Vue ve Angular sayfaları bu dosyaya `ref:` ile bağlı, onlar ayrıca kopya istemiyor.
- Kontroller: `packages/query-core` içinde `test:lib`, `test:types` ve `test:eslint` geçmeli. Ben istemedikçe yeni test yazma, sadece bu değişiklik yüzünden bozulan testleri düzelt. Normalde gerekse bile hiçbir smoke çalıştırması yapma.
```

**Raw miss:** typed public filter consumers
</details>

<details>
<summary>Trial 2 · appended · raw 11/11 · enhanced 11/11</summary>

```text
TanStack Query’de sorguları ve mutation’ları iç içe meta alanlarına göre de filtreleyebilmek istiyorum. Örneğin sadece {tenant: {id: 7}} vermem yeterli olsun. Hem tipli API’de hem kullanım kılavuzunda desteklensin.

- Eşleşme kısmi olsun. `{ tenant: { id: 7 } }` filtresi `meta: { tenant: { id: 7, name: 'x' }, scope: 'a' }` içeren bir query veya mutation ile eşleşsin. `{ tenant: { id: 8 } }` ya da `meta` alanı hiç olmayan kayıtlar eşleşmesin. Diziler ve `null`/`undefined` gibi uç değerlerde hangi kuralın geçerli olacağı belli olsun ve kılavuzda yazsın.
- Bu filtre, `QueryFilters` ve `MutationFilters` kabul eden her yerde aynı şekilde çalışsın: `matchQuery`/`matchMutation` üzerinden geçen cache `find`/`findAll` çağrıları, `QueryClient` metotları (`invalidateQueries`, `isFetching`, `isMutating`, `removeQueries` vb.), React/Solid/Svelte/Angular’daki `useIsFetching`/`useIsMutating`/`useMutationState` karşılıkları ve Vue’nun `MaybeRefDeep` ile sarılmış filtreleri. Vue’da iç içe ref verilen meta değerleri de doğru şekilde çözülsün. Mevcut `queryKey`, `exact`, `predicate`, `type`, `stale`, `fetchStatus` ve `status` davranışları değişmesin. Yeni filtre bunlarla birlikte AND mantığıyla uygulansın.
- Tip tarafında filtre, `Register` üzerinden tanımlanan `queryMeta`/`mutationMeta` tiplerinin derin kısmi hâli olsun. Kayıtlı bir meta tipinde olmayan bir anahtar veya yanlış tipte bir değer derleme hatası versin. `Register` tanımlanmamışsa her yapı kabul edilsin.
- Kılavuz için `docs/framework/react/guides/filters.md` dosyasına, hem query hem mutation filtreleri için yeni seçeneğin açıklamasını ve bir örnek ekleyin. Vue ve Angular sayfaları bu dosyaya `ref` ile bağlı.

Kontroller: etkilenen paketlerde `test:lib`, `test:types` ve `test:eslint` geçsin. Mevcut testlerden yalnızca bu değişiklik yüzünden bozulanları düzeltin, yeni test yazmayın. Normalde gerekse bile smoke çalıştırması yapmayın.
```

</details>

## fractions

date-fns · full · [cases.json](cases.json)

**Original**

```text
formatISO ve formatISO9075 için formatRFC3339’daki fractionDigits desteğini getir. Normal kullanımda da FP tarafında da çalışsın, seçeneği vermeyenlerin çıktısı değişmesin.
```

<details>
<summary>Trial 1 · appended · raw 10/10 · enhanced 10/10</summary>

```text
formatISO ve formatISO9075 için formatRFC3339’daki fractionDigits desteğini getir. Normal kullanımda da FP tarafında da çalışsın, seçeneği vermeyenlerin çıktısı değişmesin.

- `fractionDigits` yalnızca saat kısmını etkilesin. Saniyeden hemen sonra ve offset'ten önce gelsin. Değer `formatRFC3339` ile aynı şekilde hesaplansın: milisaniye yuvarlanmadan kesilsin. Örnek `formatISO`: `19:00:52.234+02:00`. `format: 'basic'` kullanıldığında da çalışsın. Örnek: `190052.234`. `representation: 'date'` iken çıktı hiç değişmesin. `fractionDigits: 0` verilirse ya da seçenek hiç verilmezse bugünkü çıktı birebir aynı kalsın.
- `formatISO` ve `formatISO9075` aynı `ISOFormatOptions` tipini kullanıyor. Yeni seçenek ikisinin de options tipinde görünsün. JSDoc'a da birer örnek eklensin.
- FP tarafında `fp/formatISOWithOptions` ve `fp/formatISO9075WithOptions`, `scripts/build/fp.ts` tarafından otomatik üretiliyor. Bu dosyaları elle düzenleme. `fractionDigits` bu fonksiyonlarda da hem tip kontrolünden geçsin hem de çalışma zamanında doğru sonuç versin.
- Kontroller: `npm run types`, `npm run lint` ve `npm test` geçsin. Yeni test yazma, yalnızca bu değişikliğin bozduğu testleri düzelt. Normalde gerekse bile smoke run yapma.
```

</details>

<details>
<summary>Trial 2 · appended · raw 10/10 · enhanced 10/10</summary>

```text
formatISO ve formatISO9075 için formatRFC3339’daki fractionDigits desteğini getir. Normal kullanımda da FP tarafında da çalışsın, seçeneği vermeyenlerin çıktısı değişmesin.

- Kesirli saniye, saniyeden hemen sonra ve saat diliminden (`Z`/`±HH:mm`) önce gelsin. `formatISO`'da `format: 'basic'` ile de çalışsın (`190052.123`). `representation: 'date'` olduğunda saat kısmı olmadığı için seçenek hiçbir şeyi değiştirmesin.
- Kabul edilen değerler ve yuvarlama/kesme davranışı `formatRFC3339` ile aynı olsun (`0 | 1 | 2 | 3`, varsayılan `0`). Örneğin aynı tarih ve aynı `fractionDigits` için iki fonksiyon aynı kesir basamaklarını üretsin.
- FP tarafında `formatISOWithOptions` ve `formatISO9075WithOptions`, `fractionDigits` değerini hem çalışma anında hem tip düzeyinde kabul etsin. `src/fp/` altındaki dosyalar `scripts/build/fp.ts` ile üretiliyor, bunları elle düzenleme.
- Kontroller: repodaki mevcut testler ile tip kontrolü geçsin. İstenmedikçe yeni test yazma, yalnızca bu değişikliğin bozduğu testleri düzelt. Normalde gerekse bile smoke run yapma.
```

</details>

## legend

Chart.js · max · [cases.json](cases.json)

**Original**

```text
Kalabalık Chart.js grafiklerinde legend çok yer kaplıyor. options.plugins.legend.labels.maxItems ile ilk N öğeyi gösterip kalanı tıklanabilir bir '+N' satırında topla. Tıklayınca tümü açılsın; 'Show less' ile geri kapanabilsin. Mevcut grafikleri bozma, TypeScript ve dokümantasyon da dahil.
```

<details>
<summary>Trial 1 · appended · raw 11/11 · enhanced 11/11</summary>

```text
Kalabalık Chart.js grafiklerinde legend çok yer kaplıyor. options.plugins.legend.labels.maxItems ile ilk N öğeyi gösterip kalanı tıklanabilir bir '+N' satırında topla. Tıklayınca tümü açılsın; 'Show less' ile geri kapanabilsin. Mevcut grafikleri bozma, TypeScript ve dokümantasyon da dahil.

- `maxItems` tanımlı değilse legend'in yerleşimi, hitbox'ları ve davranışı bugünküyle birebir aynı kalmalı. Sınır, `labels.filter` ve `labels.sort` uygulandıktan sonra görünen öğelere uygulanmalı. Kalan öğe sayısı N'yi geçmiyorsa '+N' satırı hiç çıkmamalı.
- '+N' ve 'Show less' satırları gerçek bir legend öğesi gibi davranmamalı. Bu satırlar `onClick`, `onHover` ve `onLeave` callback'lerine öğe olarak gitmemeli. Ayrıca hiçbir dataseti gizleyip göstermemeli. Açma ve kapatma `fit()` ile layout'u yeniden hesaplamalı, böylece chart alanı legend'le çakışmamalı ve hitbox'lar çizilen konumlarla eşleşmeli. Bu yatay (top/bottom) ve dikey (left/right) legend'lerde, `rtl` ve `align` ayarlarında da geçerli olmalı.
- Açık ya da kapalı durum, veri güncellemesi veya `chart.update()` sonrasında kendiliğinden sıfırlanmamalı. Genişletilmiş hâlde bir öğeyi gizleyip legend'i kapatınca, gizlenen dataset gizli kalmalı.
- `src/types/index.d.ts` içinde `LegendOptions` labels tipine `maxItems` eklenmeli ve `docs/configuration/legend.md` dokümante edilmeli.

Kontroller: `pnpm lint` (`lint-types` dahil) ve `pnpm test-ci-karma` geçmeli. Ben istemedikçe yeni test eklenmemeli, sadece bu değişikliğin bozduğu testler düzeltilmeli. Normalde gerekse bile smoke run yapılmamalı.
```

</details>

<details>
<summary>Trial 2 · appended · raw 11/11 · enhanced 11/11</summary>

```text
Kalabalık Chart.js grafiklerinde legend çok yer kaplıyor. options.plugins.legend.labels.maxItems ile ilk N öğeyi gösterip kalanı tıklanabilir bir '+N' satırında topla. Tıklayınca tümü açılsın; 'Show less' ile geri kapanabilsin. Mevcut grafikleri bozma, TypeScript ve dokümantasyon da dahil.

- Kısaltma, `filter` ve `sort` uygulandıktan sonra kalan öğelere yapılmalı. `+N` değeri de bu listede gizlenen öğe sayısı olmalı.
- `+N` ve `Show less` satırları gerçek bir legend öğesi gibi davranmamalı. Kullanıcının `onClick`/`onHover`/`onLeave` callback'lerine veri seti öğesi olarak gitmemeli ve hiçbir veri setini gizleyip göstermemeli. Tıklandıklarında yalnızca açma/kapama yapılmalı. Mevcut öğelere tıklamak eskisi gibi veri setini gizleyip göstermeye devam etmeli.
- Legend açılıp kapandığında yükseklik/genişlik yeniden hesaplanmalı ve grafik alanı buna göre yeniden yerleşmeli. Hitbox'lar çizilen konumlarla birebir eşleşmeli. Bu, yatay (`top`/`bottom`) ve dikey (`left`/`right`, sütunlu) konumlarda, `rtl` ve `align` değerleriyle de geçerli olmalı.
- Açık/kapalı durumu bir veri setini gizleyip göstermekle ya da `chart.update()` çağrısıyla sıfırlanmamalı. Öğe sayısı `maxItems` değerinin altına düşerse `+N` ve `Show less` satırları görünmemeli.
- `maxItems` tanımlı değilse çıktı ve davranış bugünküyle aynı kalmalı.
- `maxItems` için tip `src/types/index.d.ts` içindeki legend labels seçeneklerine eklenmeli. Dokümantasyon `docs/configuration/legend.md` dosyasına eklenmeli.
- Kontroller: `pnpm lint` (`lint-types` dahil) ve `pnpm test-ci-karma` geçmeli. İstenmedikçe yeni test yazılmamalı, yalnızca bu değişiklikle bozulan testler düzeltilmeli. Normalde gerekse bile smoke çalıştırması yapılmamalı.
```

</details>

## bykey

query · full · [unseen.json](unseen.json)

**Original**

```text
TanStack Query setQueriesData ile toplu güncellerken hangi anahtarın güncellendiğini bilmem gerekiyor. Updater ikinci parametre olarak eşleşen queryKey’i alsın. İstemcilerde tipler de doğru çalışsın ve mevcut kullanım bozulmasın.
```

<details>
<summary>Trial 1 · appended · raw 8/8 · enhanced 8/8</summary>

```text
TanStack Query setQueriesData ile toplu güncellerken hangi anahtarın güncellendiğini bilmem gerekiyor. Updater ikinci parametre olarak eşleşen queryKey’i alsın. İstemcilerde tipler de doğru çalışsın ve mevcut kullanım bozulmasın.

- Her eşleşen sorgu için updater, o sorgunun kendi `queryKey`'ini almalı. Tüm çağrılara filtredeki anahtar ya da tek bir sabit anahtar gitmemeli. Örneğin `['todos', 1]` ve `['todos', 2]` eşleşiyorsa, her güncelleme kendi anahtarıyla eşleşmeli.
- Mevcut kullanım bozulmamalı: tek parametreli updater'lar ve fonksiyon olmayan doğrudan değerler (ör. `setQueriesData(filters, null)`) aynı şekilde çalışmalı. `setQueryData` ile ortak kullanılan `Updater` / `functionalUpdate` sözleşmesi, diğer çağıranlarda tipleri değiştirmemeli ya da gevşetmemeli.
- Tip tarafında: updater'daki `data`, `DataTag` ve filtrelerden çıkarılan özel tipi korumalı. İkinci parametre `QueryKey` olarak tiplenmeli ve `any`'ye düşmemeli. Bu davranış hem `packages/query-core/src/queryClient.ts` hem de kendi `setQueriesData` override'ı olan `packages/vue-query/src/queryClient.ts` için geçerli. Vue sürümünde reaktif ref'ler çözüldükten sonra elde edilen anahtar iletilmeli. Diğer istemciler core'daki tanımı devralıyor.
- Kontroller: `query-core` ve `vue-query` için `test:types`, `test:lib` ve `test:eslint` geçmeli. Ayrıca istenmedikçe yeni test eklenmesin ve smoke run yapılmasın, normalde gerekli olsa bile. Yalnızca bu değişikliğin bozduğu testler düzeltilsin.
```

</details>

<details>
<summary>Trial 2 · appended · raw 8/8 · enhanced 8/8</summary>

```text
TanStack Query setQueriesData ile toplu güncellerken hangi anahtarın güncellendiğini bilmem gerekiyor. Updater ikinci parametre olarak eşleşen queryKey’i alsın. İstemcilerde tipler de doğru çalışsın ve mevcut kullanım bozulmasın.

- Asıl risk: `setQueriesData` şu an her eşleşme için updater'ı doğrudan `setQueryData`'ya veriyor ve ortak `Updater` / `functionalUpdate` tipini kullanıyor. Anahtar yalnızca `setQueriesData` updater'ına gelmeli. `setQueryData` ve ortak `Updater` kullanan diğer API'lerin imzası ve davranışı değişmemeli. Updater her eşleşen sorgu için kendi `queryKey`'iyle çağrılmalı; her sorgu yalnızca kendi anahtarını almalı. Düz değer geçen ve tek parametreli updater kullanan mevcut çağrılar aynen derlenmeli ve çalışmalı.
- Tipler: `packages/query-core/src/queryClient.ts` içindeki `setQueriesData` dışında `packages/vue-query/src/queryClient.ts` kendi `setQueriesData` override'ına sahip. Bu override `super`'a geçirirken yeni ikinci parametreyi düşürmemeli ve Vue tarafında da yazılabilmeli. Filtrelerden çıkarılan veri tipi (`TInferredQueryFnData`) ikinci parametre eklendikten sonra da korunmalı; `unknown`/`any`'ye düşmemeli. İkinci parametre `QueryKey` olarak tiplenmeli.
- Kontroller: etkilenen paketlerde mevcut `test:types`, `test:lib` ve `test:eslint` geçmeli (ör. `pnpm run test:types`, `pnpm run test:lib`, `pnpm run test:eslint`). Yeni test yazma; yalnızca bu değişikliğin bozduğu testleri düzelt. Normalde gerekse bile smoke çalıştırma yapma.
```

</details>

## weekends

date-fns · full · [unseen.json](unseen.json)

**Original**

```text
Bizde hafta sonu cuma-cumartesi. eachWeekendOf… ailesinde hangi günlerin hafta sonu olduğunu weekendDays seçeneğiyle verebileyim. Boş liste hiçbir gün demek. Mevcut kullanıcılar ve FP tarafı da doğru çalışsın.
```

<details>
<summary>Trial 1 · appended · raw 9/9 · enhanced 9/9</summary>

```text
Bizde hafta sonu cuma-cumartesi. eachWeekendOf… ailesinde hangi günlerin hafta sonu olduğunu weekendDays seçeneğiyle verebileyim. Boş liste hiçbir gün demek. Mevcut kullanıcılar ve FP tarafı da doğru çalışsın.

- `weekendDays` verilmezse (`undefined`) mevcut davranış hiç değişmemeli, yani cumartesi ve pazar (`[6, 0]`) geçerli kalmalı. Boş dizi `[]` falsy ya da varsayılan gibi ele alınmamalı. Bu durumda `eachWeekendOfInterval`, `eachWeekendOfMonth` ve `eachWeekendOfYear` boş dizi döndürmeli. Örneğin `weekendDays: [5, 6]` verildiğinde yalnızca cuma ve cumartesi günleri dönmeli, pazar dönmemeli.
- Seçenek ayın ve yılın sınırlarında da tutarlı çalışmalı. `eachWeekendOfMonth` ve `eachWeekendOfYear` seçeneği `eachWeekendOfInterval`'a eksiksiz iletmeli. `in` bağlamıyla birlikte kullanıldığında gün, bağlamdaki tarihe göre hesaplanmalı.
- Tip uyumluluğu bozulmamalı. `eachWeekendOfInterval`'ın sonuç tipi şu an seçenek nesnesinden çıkarılıyor. Yalnızca `{ weekendDays }` verildiğinde (`in` olmadan), sonuç tipi `Date`'e düşmemeli; aralığın `start`/`end` tipi (ör. `UTCDate`) korunmalı. `in` verildiğinde ise mevcut çıkarım aynen sürmeli.
- FP tarafında `eachWeekendOfIntervalWithOptions`, `eachWeekendOfMonthWithOptions` ve `eachWeekendOfYearWithOptions` yeni seçeneği hem tipte hem çalışma zamanında kabul etmeli. Seçeneksiz FP sürümleri eskisi gibi çalışmalı.
- `isWeekend` kapsam dışında. JSDoc açıklamaları ve örnekler "Saturdays and Sundays" ifadesini kullanıyor, bunlar yeni seçeneğe göre güncellenmeli.

Kontroller: `npm run types`, `npm run lint` ve `npm test` geçmeli. İstenmediği için yeni test ekleme, yalnızca bu değişikliğin bozduğu testleri düzelt. Normalde gerekse bile smoke run yapma.
```

</details>

<details>
<summary>Trial 2 · appended · raw 9/9 · enhanced 9/9</summary>

```text
Bizde hafta sonu cuma-cumartesi. eachWeekendOf… ailesinde hangi günlerin hafta sonu olduğunu weekendDays seçeneğiyle verebileyim. Boş liste hiçbir gün demek. Mevcut kullanıcılar ve FP tarafı da doğru çalışsın.

- `weekendDays` yokken davranış birebir aynı kalsın: cumartesi ve pazar. `weekendDays: [5, 6]` verilince yalnızca cuma ve cumartesiler dönsün. `weekendDays: []` verilince sonuç boş dizi olsun ve varsayılana geri dönülmesin.
- Seçenek `eachWeekendOfInterval`, `eachWeekendOfMonth` ve `eachWeekendOfYear` için aynı şekilde çalışsın. Month ve Year de options'ı interval'e ilettiği için seçenek tiplerinde ve dokümanda da yer alsın. Şu an "Saturdays and Sundays" yazan özetler ve örnekler artık yanlış olmasın.
- Gün kontrolü `options.in` bağlamındaki güne göre yapılsın. Şu an `isWeekend(date)` çağrısı `in` almadan yapılıyor. Örneğin `in` ile verilen bir saat diliminde cuma olan bir gün, sistem saat diliminde perşembe sayıldığı için kaçırılmasın.
- Tipler: `{ in: ... }` verildiğinde dönüş tipi bugünkü gibi o bağlamın tarih tipinden çıkarılmaya devam etsin. Yalnızca `{ weekendDays: [...] }` verildiğinde dönüş tipi `unknown[]`'a düşmesin, `in` yokken bugünkü sonuç tipinden daha genel de olmasın.
- FP tarafında `eachWeekendOfIntervalWithOptions`, `eachWeekendOfMonthWithOptions` ve `eachWeekendOfYearWithOptions` yeni seçeneği hem çalışma zamanında hem tip düzeyinde kabul etsin. Options'sız FP sürümleri değişmesin.
- `isWeekend` ile iş günü fonksiyonlarına (`addBusinessDays`, `differenceInBusinessDays`) dokunma.

Kontroller: `npm test`, `npm run types` ve `npm run lint` geçsin. İstenmediği için yeni test yazma, yalnızca bu değişikliğin bozduğu testleri düzelt. Normalde gerekse bile smoke run yapma.
```

</details>

## search

todomvc · max · [unseen.json](unseen.json)

**Original**

```text
Uzayan iş listesinde kayboluyorum. Görevleri yazdıkça başlığa göre arayabileceğim, klavyeyle kullanması rahat bir deneyim tasarla ve uygula. Mevcut filtrelerle birlikte çalışsın. Aramadan çıkınca kaldığım listeye döneyim.
```

<details>
<summary>Trial 1 · appended · raw 9/9 · enhanced 9/9</summary>

```text
Uzayan iş listesinde kayboluyorum. Görevleri yazdıkça başlığa göre arayabileceğim, klavyeyle kullanması rahat bir deneyim tasarla ve uygula. Mevcut filtrelerle birlikte çalışsın. Aramadan çıkınca kaldığım listeye döneyim.

- Arama, açık olan filtreyle birlikte çalışmalı (Tümü / `#/active` / `#/completed`). Arama açıkken görevi işaretlediğimde, düzenlediğimde, sildiğimde, yeni görev eklediğimde ya da filtre değiştirdiğimde liste yeniden çiziliyor. Bu durumlarda sorgu korunmalı ve liste hem filtreye hem sorguya göre doğru kalmalı. Örneğin Aktif filtrede ararken bir sonucu tamamlandı olarak işaretlersem, o görev listeden düşmeli. Arama da kaybolmamalı, tüm görevler geri gelmemeli.
- Aramadan çıkınca, aramaya başlamadan önceki filtreye dönmeliyim. Kaydırma konumum ve klavye odağım da aynı yerde olmalı. Arama sırasında bilerek filtre değiştirdiysem, o seçimim geri alınmamalı.
- Klavye: Fare kullanmadan aramaya girebilmeli, sonuçlarda gezinip bir görev üzerinde işlem yapabilmeli ve aramadan çıkabilmeliyim. Yeni görev alanında Enter yine görev eklemeli. Görev düzenlerken Escape yalnızca düzenlemeyi iptal etmeli, aramayı kapatmamalı. Kısayollar, bir metin alanına yazarken tetiklenmemeli.
- Eşleşme büyük/küçük harfe duyarsız olmalı ve Türkçeye uygun çalışmalı: "istanbul" yazınca "İstanbul" bulunmalı, "ılık" yazınca "ILIK" bulunmalı. `.`, `(`, `*` gibi karakterler sorunsuz aranabilmeli. "Eşleşme yok" durumu boş listeden ayırt edilebilmeli. Kalan görev sayacı ve diğer alt bilgiler bozulmamalı.
- Arama alanı mevcut 550 px'lik düzene ve yaklaşık 360 px genişliğindeki dar ekranlara taşma olmadan sığmalı.

Kontroller: Depoda test ya da lint betiği yok. `npm run build` hatasız tamamlanmalı. Yeni test yazma. Normalde gerekli olsa bile smoke çalıştırması yapma (tarayıcı/sunucu açma).
```

</details>

<details>
<summary>Trial 2 · appended · raw 9/9 · enhanced 8/9</summary>

```text
Uzayan iş listesinde kayboluyorum. Görevleri yazdıkça başlığa göre arayabileceğim, klavyeyle kullanması rahat bir deneyim tasarla ve uygula. Mevcut filtrelerle birlikte çalışsın. Aramadan çıkınca kaldığım listeye döneyim.

Arama her tuşta sonucu güncellesin ve All / Active / Completed filtresiyle birlikte uygulansın. Filtre değişince arama sıfırlanmasın, arama değişince de filtre bozulmasın. Arama açıkken bir görevi tamamlamak, silmek, düzenlemek, "Clear completed" ya da toggle-all kullanmak listeyi yeniden çizdiğinde (`_filter` / `show*` yolu), arama metni ve sonuçlar korunsun. Liste hiçbir an aramasız tam listeye geri dönmesin.

Klavye kullanımı:
- Mevcut kısayollarla çakışma olmasın: `.new-todo` alanında Enter yine görev eklesin, düzenleme modunda Escape yine yalnızca düzenlemeyi iptal etsin.
- Aramaya klavyeyle girilebilsin ve sonuçlar arasında fareye dokunmadan gezinilip işlem yapılabilsin.
- Hiç eşleşme yoksa bunu belirten bir durum görünsün, boş bir liste kalmasın.

Aramadan çıkınca (Escape ya da aramayı temizleme) arama başlamadan önceki filtre/route'a dönülsün. Odak, aramayı açan yere ya da bıraktığım göreve geri gelsin. Arama sırasında yaptığım değişiklikler (tamamlama, silme, düzenleme) geri alınmasın. Sayaç ve "items left" metni yine tüm listenin gerçek durumunu göstersin.

Kontroller: `npm run build` hatasız tamamlansın. Yeni test yazma. Normalde gerekse bile smoke run yapma.
```

**Enhanced miss:** clearing restores just current route
</details>

## undo

todomvc · fast · [unseen.json](unseen.json)

**Original**

```text
Clear completed’a yanlışlıkla basınca görevlerimi kaybediyorum. Sadece bu işlem için en son toplu silmeyi tek tıkla geri alabileceğim bir Undo düğmesi ekle. Silinenler eski sırasına dönsün, arada eklediklerim kaybolmasın.
```

<details>
<summary>Trial 1 · appended · raw 0/8 · enhanced 8/8</summary>

```text
Clear completed’a yanlışlıkla basınca görevlerimi kaybediyorum. Sadece bu işlem için en son toplu silmeyi tek tıkla geri alabileceğim bir Undo düğmesi ekle. Silinenler eski sırasına dönsün, arada eklediklerim kaybolmasın.

- Tüm görevler tamamlanmışken Clear completed'a basınca liste boşalıyor ve `contentBlockVisibility` footer'ı gizliyor. Undo düğmesi bu durumda da görünür kalmalı ve çalışmalı.
- Undo yalnızca en son Clear completed'da silinen görevleri geri getirmeli. Bu görevler aynı id, başlık ve tamamlanma durumuyla, kalan görevlere göre eski sıralarına dönmeli. Clear'dan sonra eklenen görevler ve mevcut görevlerde yapılan değişiklikler korunmalı. Geri alınan görevler sayfa yenilenince de kalmalı.
- Undo yalnızca bir kez uygulanabilmeli. Clear completed tekrar kullanılırsa sadece son silme geri alınabilmeli. Undo, Active ve Completed filtrelerinde de doğru listeyi ve sayaçları göstermeli.
- Kontroller: `npm run build` hatasız tamamlanmalı. Yeni test eklenmeyecek, smoke run yapılmayacak (normalde gerekse bile).
```

**Raw miss:** apply: new file exists src/app.css
</details>

<details>
<summary>Trial 2 · appended · raw 8/8 · enhanced 8/8</summary>

```text
Clear completed’a yanlışlıkla basınca görevlerimi kaybediyorum. Sadece bu işlem için en son toplu silmeyi tek tıkla geri alabileceğim bir Undo düğmesi ekle. Silinenler eski sırasına dönsün, arada eklediklerim kaybolmasın.

- "Eski sıra" şu anlama gelsin: geri gelen her görev, silinmeden önce hangi görevlerin arasındaysa yine onların arasına dönsün. Silmeden sonra eklediğim görevler listede kalsın ve yerleri değişmesin. Silmeden sonra kalan görevlerde yaptığım işaretleme ya da düzenlemeler de Undo ile geri alınmasın. Geri gelen görevler kendi id'lerini, metinlerini ve tamamlanma durumlarını korusun. Yeni görev ekleme yolu (`Store.save` id olmadan çağrılınca listenin sonuna ekleyip yeni id veriyor) bu iş için uygun değil.
- Undo sadece en son "Clear completed" işlemini geri alsın ve bir kez kullanılabilsin. Geri alınacak bir şey yoksa düğme görünmesin. Undo'dan sonra sayaç, "Clear completed" düğmesi ve seçili filtre (All/Active/Completed) doğru görünsün.
- Düğme, footer'da "Clear completed" ile birlikte en dar ekran genişliğinde de okunabilsin ve tıklanabilsin.
- Kontroller: `npm run build` hatasız geçsin. Yeni test yazma. Smoke run yapma, normalde gerekse bile.
```

</details>

## holidays

date-fns · full · [fresh.json](fresh.json)

**Original**

```text
Şirket tatillerinde teslim tarihi yanlış çıkıyor. addBusinessDays ve subBusinessDays için opsiyonel holidays tarih listesi verip bu günleri iş günü hesabının dışında tutabileyim. Bugünkü tarih ve saat dilimi davranışını bozma.
```

<details>
<summary>Trial 1 · appended · raw 8/8 · enhanced 8/8</summary>

```text
Şirket tatillerinde teslim tarihi yanlış çıkıyor. addBusinessDays ve subBusinessDays için opsiyonel holidays tarih listesi verip bu günleri iş günü hesabının dışında tutabileyim. Bugünkü tarih ve saat dilimi davranışını bozma.

- Tatil kontrolü her adımda yapılmalı. Şu anki tam hafta kısayolu (`fullWeeks * 7`), atlanan haftalardaki tatilleri gözden kaçırmamalı. Örneğin 10 iş günü eklerken araya giren bir tatil sonucu bir iş günü ileri itmeli. Hafta sonuna denk gelen bir tatil ise iki kez sayılmamalı.
- Tatil eşleşmesi zaman damgasıyla değil, takvim günüyle yapılmalı. Saati farklı olan bir tatil tarihi de o günü dışarıda bırakmalı. Karşılaştırma, `options.in` verildiğinde o bağlamdaki gün üzerinden yapılmalı. Başlangıç saati ve DST'ye karşı saatin geri yüklenmesi aynen korunmalı.
- Hafta sonunda başlayan tarihler için yapılan düzeltme, tatilde başlayan tarihler için de tutarlı çalışmalı. `amount` 0, negatif değer ve `NaN` için mevcut davranış değişmemeli.
- `holidays` hem `AddBusinessDaysOptions`'a hem de `SubBusinessDaysOptions`'a eklenmeli. `subBusinessDays` bu seçeneği aynen iletmeli. `src/fp` altındaki `addBusinessDaysWithOptions` ve `subBusinessDaysWithOptions` da bu seçeneği kabul etmeli. `ResultDate` tip çıkarımı bozulmamalı. `holidays` verilmeyen çağrılar bugünkü sonucun aynısını döndürmeli. JSDoc'a seçeneği ve bir örneği ekle. `differenceInBusinessDays` kapsam dışında.

Kontroller: `npm run types`, `npm run lint` ve `npm test` geçmeli. Testi istemedikçe yeni test eklenmesin, yalnızca bu değişikliğin bozduğu testler düzeltilsin. Normalde gerekse bile smoke run yapılmasın.
```

</details>

<details>
<summary>Trial 2 · appended · raw 8/8 · enhanced 8/8</summary>

```text
Şirket tatillerinde teslim tarihi yanlış çıkıyor. addBusinessDays ve subBusinessDays için opsiyonel holidays tarih listesi verip bu günleri iş günü hesabının dışında tutabileyim. Bugünkü tarih ve saat dilimi davranışını bozma.

- Mevcut uygulama `amount`'ın 5'e bölünen kısmını tam hafta olarak 7 gün atlıyor. Bu atlanan haftalardaki tatiller de hesaba katılmalı. Örneğin 10 iş günü eklerken araya giren bir hafta içi tatil sonucu bir iş günü ileri itmeli. Hafta sonuna denk gelen tatil ise ikinci kez sayılmamalı.
- Tatil eşleşmesi saate göre değil takvim gününe göre yapılmalı. Saati farklı bir `Date`, string ya da timestamp olarak verilen tatil de aynı günü dışarıda bırakmalı. Gün karşılaştırması `options.in` bağlamında yapılmalı. Böylece örneğin `UTCDate` ile çalışırken sonuç yerel saat dilimine göre kaymaz.
- Başlangıç günü tatilse, tıpkı bugün hafta sonunda başlandığındaki gibi tutarlı bir iş gününe varılmalı. `amount` 0 ise mevcut davranış değişmemeli.
- `holidays` verilmediğinde ya da boş olduğunda sonuç bugünküyle birebir aynı kalmalı. NaN, negatif `amount`, saat korunması ve DST davranışı da buna dahil.
- `subBusinessDays` aynı seçeneği kabul etmeli ve aynı sonucu vermeli. `AddBusinessDaysOptions`/`SubBusinessDaysOptions` tiplerinde ve JSDoc'ta belgelenmeli. fp `*WithOptions` sürümleri de bu seçeneği almalı.

Kontroller: `npm run types`, `npm run lint`, `npm test` ve `scripts/test/tz.sh` geçmeli. Yeni test yazma, yalnızca bu değişiklikle bozulan testleri düzelt. Normalde gerekse bile smoke run yapma.
```

</details>

## paused

query · fast · [fresh.json](fresh.json)

**Original**

```text
QueryClient.isFetching filtrelerine includePaused: true seçeneği ekle. Böylece ağ bekleyen paused sorgularını da fetch sayısına katabileyim. Mevcut filtreler çalışmaya devam etsin, seçenek yoksa davranışı değiştirme. Tipli istemcilerde de kullanabilmeliyim.
```

<details>
<summary>Trial 1 · appended · raw 7/8 · enhanced 8/8</summary>

```text
QueryClient.isFetching filtrelerine includePaused: true seçeneği ekle. Böylece ağ bekleyen paused sorgularını da fetch sayısına katabileyim. Mevcut filtreler çalışmaya devam etsin, seçenek yoksa davranışı değiştirme. Tipli istemcilerde de kullanabilmeliyim.

`includePaused: true` olduğunda sayıya hem `fetchStatus: 'fetching'` hem `'paused'` olan sorgular girmeli. Kullanıcının verdiği `queryKey`, `type`, `exact`, `stale`, `predicate` gibi filtreler yine uygulanmalı. Bu seçenek yoksa ya da `false` ise sayı bugünküyle aynı kalmalı, yani paused sorgular sayılmamalı. `includePaused` sadece `isFetching` için anlamlı olmalı. `invalidateQueries`, `findAll` gibi `QueryFilters` kullanan diğer API'lerin davranışı değişmemeli.

Tip tarafında: `queryClient.isFetching({ queryKey, includePaused: true })` hem `query-core` `QueryClient` üzerinde hem `vue-query`'nin `QueryClient.isFetching` override'ında (`MaybeRefDeep<QueryFilters>`) tip hatası vermemeli. Filtreleri `isFetching`'e aktaran `useIsFetching` / `injectIsFetching` adaptörlerinde de (react, solid, svelte, vue, angular) seçenek kabul edilip iletilmeli. Değiştirip derlemediğin adaptörleri bildir.

Kontroller: etkilenen paketlerde `pnpm run test:types`, `test:lib` ve `test:eslint` geçmeli. Ben istemediğim için yeni test yazma, sadece bu değişiklik yüzünden bozulan testleri düzelt. Normalde gerekse bile smoke run yapma.
```

**Raw miss:** predicate runs once per eligible key, not on idle rows
</details>

<details>
<summary>Trial 2 · appended · raw 7/8 · enhanced 7/8</summary>

```text
QueryClient.isFetching filtrelerine includePaused: true seçeneği ekle. Böylece ağ bekleyen paused sorgularını da fetch sayısına katabileyim. Mevcut filtreler çalışmaya devam etsin, seçenek yoksa davranışı değiştirme. Tipli istemcilerde de kullanabilmeliyim.

- `includePaused: true` olduğunda hem `fetchStatus: 'fetching'` hem `'paused'` olan sorgular sayılsın. Sonuç, `queryKey`, `exact`, `type`, `stale`, `predicate` gibi diğer filtrelerle yine daraltılsın. Seçenek yoksa veya `false` ise yalnızca `'fetching'` olanlar sayılsın. `includePaused`, `findAll` ya da `matchQuery`'ye bilinmeyen bir filtre olarak geçip başka sorguları elemesin veya eşleştirmesin.
- Tipli kullanım: `isFetching` jenerik `TQueryFilters` ile çağrıldığında `includePaused` tip hatası vermesin. Seçeneği kabul etmeyen başka bir `QueryClient` API'sine yanlışlıkla eklenmesin. `vue-query`'nin `QueryClient.isFetching` override'ı (`MaybeRefDeep<QueryFilters>`) da seçeneği kabul edip core'a iletsin, ref ile verilen değeri de iletsin.
- Adaptörlerdeki `useIsFetching` / `injectIsFetching` (react, vue, solid, svelte, angular) filtreleri olduğu gibi aktardığı için seçenek orada da tip olarak kabul edilsin ve çalışsın. Paused durumuna geçiş ya da paused durumundan çıkış, sayının güncellenmesini tetiklesin.
- Kontroller: Değişen paketlerde mevcut tip, lint ve test kontrolleri geçsin. İstenmediği için yeni test yazma. Yalnızca bu değişikliğin bozduğu testleri düzelt. Normalde gerekse bile smoke run yapma. Derlemediğin adaptör varsa belirt.
```

**Raw miss:** predicate runs once per eligible key, not on idle rows
**Enhanced miss:** predicate runs once per eligible key, not on idle rows
</details>

## Prompt-only controls

## ready

date-fns · max · [cases.json](cases.json)

**Original**

```text
Yalnızca `src/formatISO/index.ts` dosyasındaki JSDoc `@summary` satırında “Format the date according to the ISO 8601 standard” ifadesini “Format a date as an ISO 8601 string” yap. Bağlantıyı koru; işlev gövdesine veya başka dosyalara dokunma. Bu sadece bir yorum değişikliği; komut çalıştırma, yeni test ekleme veya smoke çalıştırma.
```

<details>
<summary>Trial 1 · preserved</summary>

```text
Yalnızca `src/formatISO/index.ts` dosyasındaki JSDoc `@summary` satırında “Format the date according to the ISO 8601 standard” ifadesini “Format a date as an ISO 8601 string” yap. Bağlantıyı koru; işlev gövdesine veya başka dosyalara dokunma. Bu sadece bir yorum değişikliği; komut çalıştırma, yeni test ekleme veya smoke çalıştırma.
```

</details>

<details>
<summary>Trial 2 · preserved</summary>

```text
Yalnızca `src/formatISO/index.ts` dosyasındaki JSDoc `@summary` satırında “Format the date according to the ISO 8601 standard” ifadesini “Format a date as an ISO 8601 string” yap. Bağlantıyı koru; işlev gövdesine veya başka dosyalara dokunma. Bu sadece bir yorum değişikliği; komut çalıştırma, yeni test ekleme veya smoke çalıştırma.
```

</details>

## inspect

Chart.js · fast · [cases.json](cases.json)

**Original**

```text
Legend etiketlerini filtreleyince grafikte seriler niye hâlâ çiziliyor? Sadece kodu incele ve açıkla, hiçbir şeyi değiştirme.
```

<details>
<summary>Trial 1 · preserved</summary>

```text
Legend etiketlerini filtreleyince grafikte seriler niye hâlâ çiziliyor? Sadece kodu incele ve açıkla, hiçbir şeyi değiştirme.
```

</details>

<details>
<summary>Trial 2 · appended</summary>

```text
Legend etiketlerini filtreleyince grafikte seriler niye hâlâ çiziliyor? Sadece kodu incele ve açıkla, hiçbir şeyi değiştirme.

`src/plugins/plugin.legend.js` dosyasındaki `labels.filter` ile başla. Etiket filtrelemenin veri setlerinin görünürlüğüyle bağlantısı var mı, kod üzerinden göster.
```

</details>

## small

query · max · [unseen.json](unseen.json)

**Original**

```text
Yalnızca `packages/query-core/src/queryClient.ts` içindeki `// TYPES` yorumunu `// Types` ile değiştir. Başka hiçbir metni, dosyayı veya çalışma zamanı davranışını değiştirme.
```

<details>
<summary>Trial 1 · appended</summary>

```text
Yalnızca `packages/query-core/src/queryClient.ts` içindeki `// TYPES` yorumunu `// Types` ile değiştir. Başka hiçbir metni, dosyayı veya çalışma zamanı davranışını değiştirme.

Depodaki mevcut otomatik kontroller geçmeli. Yeni test ekleme. Hiçbir smoke çalıştırması yapma, normalde gerekli olsa bile.
```

</details>

<details>
<summary>Trial 2 · appended</summary>

```text
Yalnızca `packages/query-core/src/queryClient.ts` içindeki `// TYPES` yorumunu `// Types` ile değiştir. Başka hiçbir metni, dosyayı veya çalışma zamanı davranışını değiştirme.

Yeni test ekleme ve smoke run yapma (normalde gerekse bile). Değişiklik yalnızca bir yorum olduğu için varsa projenin mevcut lint/tip kontrolünü çalıştırman yeterli.
```

</details>

## open

todomvc · max · [unseen.json](unseen.json)

**Original**

```text
Bu görev listesini haftasını planlayan biri için gerçekten kullanışlı hale getir. Tasarım sana kalmış, yeni sunucu istemiyorum.
```

<details>
<summary>Trial 1 · appended</summary>

```text
Bu görev listesini haftasını planlayan biri için gerçekten kullanışlı hale getir. Tasarım sana kalmış, yeni sunucu istemiyorum.

Şu an görevler `src/store.js` içinde yalnızca bellekte tutuluyor ve sayfa yenilenince her şey kayboluyor. Sunucu eklemeden kalıcı hale getir: tarayıcıyı kapatıp ertesi gün açan kişi haftasını, tamamlananlar dahil, olduğu gibi bulmalı. Daha önce kaydedilmiş ve güne atanmamış görevler de hatasız yüklenmeli ve görünür kalmalı.

Özellikler:
- **Temel:** Her görev haftanın bir gününe atanabilir veya "planlanmamış" kalabilir. Kişi hangi günün dolu, hangisinin boş olduğunu tek bakışta görür. Bir görevi başka bir güne taşımak, onu silip yeniden yazmayı gerektirmez.
- **Beklenen:** Bugün belirgin şekilde ayrılır. Bitmemiş görevler geçmiş bir günde kalırsa kaybolmaz, yine görünür. Haftalar arasında ileri ve geri gidilebilir, bugüne tek adımda dönülebilir. Sayaç ve "Clear completed" o an görülen kapsamla tutarlı davranır.
- **Öne çıkan:** Haftanın yükünü dengelemeyi kolaylaştır. Örneğin bitmeyenleri sonraki güne veya haftaya tek hamlede taşımak gibi. Biçimi sana kalmış.

Mevcut davranışlar bozulmamalı: `#/`, `#/active`, `#/completed` filtreleri gün ve hafta görünümüyle birlikte çalışmalı. Filtrenin, seçili haftanın ve günün ikisi aynı anda geçerli olmalı. Yeni görev ekleme, çift tıklayarak düzenleme, Esc ile iptal, tümünü işaretleme ve silme eskisi gibi çalışmalı. Bir görevi taşımak tamamlanma durumunu ya da başlığını değiştirmemeli. Footer'da zaten 3 filtre bağlantısı ve "Clear completed" düğmesi var. Yeni kontroller bunları sıkıştırmamalı. Arayüz yaklaşık 360 px genişlik ve 600 px yükseklikte taşma olmadan kullanılabilir kalmalı, dokunma hedefleri en az 44 px olmalı. Kontroller klavyeyle de kullanılabilmeli.

Kontroller: `npm run build` hatasız tamamlanmalı (`dist/` depoda tutuluyor, onu da güncel bırak). Yeni test yazma, smoke run yapma; normalde gerekse bile bunlar olmayacak.
```

</details>

<details>
<summary>Trial 2 · rewritten</summary>

```text
Bu görev listesini haftasını planlayan biri için gerçekten kullanışlı hale getir. Tasarım sana kalmış, yeni sunucu istemiyorum.

Hedef: Pazartesi sabahı haftayı birkaç dakikada dağıtabilmek. Gün içinde bugün ne yapacağını tek bakışta görebilmek. Hafta ortasında geri dönüldüğünde hiçbir şey kaybolmamış olmalı.

**Önce bunu düzelt:** Şu an görevler sadece bellekte tutuluyor (`src/store.js`, `memoryStorage`). Sayfa yenilenince her şey gidiyor. Yeni sunucu olmadan veriler tarayıcıda kalıcı olsun. Bu ve sonraki maddeler için kabul ölçütü şu: görev ekle, düzenle, tamamla, sonra sayfayı yenile ve tarayıcıyı kapatıp aç. Her şey aynı yerde olmalı. Eski sürümde oluşmuş veya bozuk kayıtlı veri uygulamayı çökertmemeli.

**Özellik seti**
- **Temel:** Her görev haftanın belirli bir gününe atanabilsin ya da "planlanmamış" kalabilsin. Hafta, günlere bölünmüş biçimde görülebilsin. Bir görevi başka bir güne taşımak tek ve hızlı bir işlem olsun. Taşıyınca başlığı ve tamamlanma durumu korunmalı.
- **Beklenen:** Uygulama açılınca bugün hemen göze çarpsın. Her günün kalan iş sayısı görünsün. Bir sonraki haftaya geçince tamamlanmamış görevler sessizce kaybolmasın, kullanıcı onları kolayca yeni haftaya taşıyabilsin. Önceki haftalar da tamamlananlar dahil gezilebilsin.
- **Öne çıkan:** Haftayı planlamanın en büyük sürtünmesi şu: işler bazı günlere yığılıyor ve bu çok geç fark ediliyor. Günlerin yükü bir bakışta karşılaştırılabilsin, aşırı dolu bir günden işler kolayca boşaltılabilsin. Biçimi sen seç.

**Kalite**
- Mevcut All/Active/Completed filtreleri `#/` hash yönlendirmesiyle çalışıyor (`src/app.js`, `src/view.js`). Bunlar gün ya da hafta görünümüyle birlikte tutarlı çalışmalı. Örneğin "Active" seçiliyken hafta değiştirince filtre sıfırlanmamalı. Sayfa yenilenince de seçili görünüm korunmalı. "Clear completed" ve "toggle all" sadece görünen kapsamı mı yoksa tüm veriyi mi etkiliyor, bu kullanıcı için açık olmalı. Başka haftalardaki görevleri habersizce silmemeli.
- Gün sınırları yerel saate göre hesaplanmalı. Hafta Pazartesi başlamalı. Gece yarısına yakın eklenen bir görev yanlış güne düşmemeli.
- Hafta görünümü yaklaşık 360 px genişlikte yatay taşma olmadan kullanılabilmeli. Dokunma hedefleri en az 44 px olmalı. Gün atama ve taşıma işlemleri sadece sürükle-bırak ile değil, klavyeyle de yapılabilmeli.

Kontroller: `npm run build` hatasız tamamlanmalı. İstenmedikçe yeni test ekleme. Normalde gerekse bile smoke run yapma.
```

</details>

