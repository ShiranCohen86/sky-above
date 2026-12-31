// חיפוש יישוב (MKT-33b). הרשימה מ-GeoNames, CC BY 4.0: קוצרה, ותוקנו בה שמות. החיפוש כולו בטלפון, שום אות לא נשלחת.
// שורה: שמות בעברית/כתיב נוסף|שמות באנגלית|רוחב*1000|אורך*1000. הסדר הוא לפי גודל, ובסוף יישובים שחסרים במקור ונוספו ביד. רשימת הערים שב-app.js נשארת גיבוי אם הקובץ לא נטען.
(function () {
  const DATA = `ירושלים|Jerusalem/Yerushalayim|31769|35216
תל אביב-יפו/תל אביב|Tel Aviv-Yafo|32081|34781
עזה|Gaza|31502|34467
חיפה|Haifa|32813|34999
ראשון לציון|Rishon LeZion|31971|34789
פתח תקווה/פתח תיקוה|Petah Tikva|32087|34887
נתניה|Netanya|32333|34860
אשדוד|Ashdod|31792|34650
בני ברק|Bnei Brak|32081|34834
חולון|Holon|32010|34779
באר שבע|Beersheba/Beer Sheva|31252|34791
|Khan Yunis|31340|34306
רמת גן|Ramat Gan|32082|34811
|Jabalya|31527|34483
חברון|Hebron|31529|35094
רחובות|Rehovot|31894|34812
אשקלון|Ashkelon|31669|34571
שכם|Nablus/Shechem|32221|35254
בת ים|Bat Yam|32024|34752
רפיח|Rafah|31297|34244
בית שמש|Beit Shemesh|31731|34993
כפר סבא|Kfar Saba|32175|34907
יפו|Jaffa/Yafo|32050|34752
הרצליה|Herzliya|32166|34825
חדרה|Hadera|32442|34904
מודיעין-מכבים-רעות/מודיעין/מכבים רעות/רעות|Modiin-Maccabim-Reut|31894|35015
נצרת|Nazareth/Natzrat|32701|35297
לוד/לד|Lod/Lydda|31947|34890
מודיעין עילית|Modiin Ilit|31932|35044
רמלה|Ramla|31926|34864
רעננה|Raanana|32184|34874
ראש העין|Rosh HaAyin|32096|34957
הוד השרון|Hod HaSharon|32159|34893
קריית גת|Kiryat Gat|31610|34764
גבעתיים/גיבעתיים|Givatayim|32072|34813
|Dayr al Balah|31418|34349
קריית אתא|Kiryat Ata|32811|35113
נהריה|Nahariyya|33009|35098
|Bayt Lahya|31546|34495
ביתר עילית|Beitar Illit|31700|35117
אום אל-פחם/אם אל פחם|Umm el Fahm/Um al Fahm|32518|35154
אילת|Eilat/Elat|29558|34948
עכו|Acre/Akko|32928|35076
נס ציונה|Ness Ziona|31929|34799
אלעד|Elad|32050|34954
יבנה|Yavne|31878|34740
רמת השרון|Ramat HaSharon|32146|34839
כרמיאל|Karmiel|32910|35298
עפולה|Afula|32609|35289
פרדס חנה-כרכור|Pardes Hanna Karkur|32474|34978
טבריה|Tiberias/Tveria|32794|35532
טול כרם|Tulkarm|32312|35027
טייבה/א טיבה|Tayibe|32266|35009
קריית ביאליק|Kiryat Bialik|32828|35086
רמאללה/ראמאללא|Ramallah|31900|35204
נתיבות|Netivot|31423|34589
נוף הגליל/נצרת עלית|Nof HaGalil/Nazareth Illit|32708|35325
קריית מוצקין|Kiryat Motzkin|32837|35078
קלקיליה|Qalqilyah|32190|34971
שפרעם|Shefa-Amr/Shfaram/Shefaram|32806|35169
|Yatta|31446|35094
קריית אונו|Kiryat Ono|32061|34856
קריית ים|Kiryat Yam|32850|35070
מעלה אדומים/מעלה אדמים|Maale Adummim|31777|35299
|Al Birah|31910|35216
בית חאנון|Bayt Hanun|31535|34536
אור יהודה|Or Yehuda|32029|34858
דימונה|Dimona|31071|35033
|An Nusayrat|31449|34392
צפת|Safed/Tzfat/Zefat|32965|35496
|Shufat|31817|35227
|Al Burayj|31439|34403
ג'נין|Jenin|32459|35301
אופקים/אפקים|Ofaqim|31314|34620
סח'נין/סכנין|Sakhnin|32865|35298
בני סוהילה|Bani Suhayla|31343|34323
גדרה|Gedera|31815|34780
באקה אל-גרבייה/בקה אל ע'רביה|Baqa el Gharbiya|32418|35043
יהוד-מונוסון|Yehud-Monosson|32028|34880
בית לחם|Bethlehem|31705|35204
גבעת שמואל/גיבעת שמואל|Givat Shmuel|32078|34849
ערד|Arad|31259|35213
טירת כרמל|Tirat Carmel|32760|34969
באר יעקב|Beer Yaaqov|31939|34837
שדרות|Sderot|31525|34597
|Az Zahiriyah|31410|34973
|Bayt Hanina|31830|35225
טירה/א טירה|Tira|32234|34950
טמרה/תמרה|Tamra|32853|35199
מגדל העמק|Migdal HaEmeq|32678|35242
יהוד|Yehud|32033|34891
|Atarut|31867|35217
קריית מלאכי|Kiryat Malachi|31729|34746
צוריף|Surif City|31651|35064
גני תקווה/גני תיקווה|Ganei Tikva|32060|34873
דאלית אל-כרמל/דליית אל כרמל/עיר הכרמל|Daliyat al-Karmel|32694|35047
ערערה/עארה-ערערה|Ara-Arara|32496|35093
|Ar Ram wa Dahiyat al Barid|31849|35234
כפר יונה|Kfar Yona|32317|34935
נשר|Nesher|32766|35044
מבשרת ציון|Mevasseret Tsiyyon|31802|35151
גן יבנה|Gan Yavne|31787|34707
כפר קאסם/כפר קסם|Kafr Qasim|32114|34976
יקנעם עילית/יוקנעם עילית/יקנעם עלית|Yoqneam Illit|32647|35092
זיכרון יעקב/זכרון יעקב|Zikhron Yaaqov|32569|34954
מע'אר/מג'אר/מע'ר/מראר|Maghar|32889|35408
כפר כנא|Kafr Kanna|32747|35342
קריית שמונה|Kiryat Shmona|33212|35570
קדימה צורן|Kadima Zoran|32278|34919
מעלות-תרשיחא/תרשיחא|Maalot-Tarshiha|33017|35267
חורה|Hura|31301|34936
ג'דיידה-מכר|Judeida Makr|32928|35157
כסייפה|Kuseife/Kseifa|31245|35093
|Halhul|31580|35102
|Dura|31508|35029
שהם/שוהם|Shoham|31999|34946
אריאל|Ariel|32106|35184
תל שבע/תל א סבע|Tel Sheva|31249|34860
כפר מנדא|Kafr Manda|32811|35261
|Bani Naim|31516|35164
יריחו|Jericho|31867|35450
רהט/רהת|Rahat|31395|34757
אל-קרארה|Al Qararah|31374|34341
א-סמוע|As Samu|31397|35066
|Qabatiyah|32410|35281
כפר קרע|Kafr Qari|32505|35052
אור עקיבא|Or Akiva|32506|34921
יפיע/יפא|Yafa|32689|35278
|Idhna|31559|34974
|Abasan al Kabirah|31319|34340
קריית טבעון|Kiryat Tivon|32712|35125
|Sair|31579|35140
ערערה בנגב|Arara BaNegev|31160|35023
|Al Ayzariyah|31771|35269
ירכא|Yirka|32954|35212
|Balatah|32212|35286
קלנסוה|Qalansuwa|32285|34981
בית שאן|Beit Shean|32497|35496
|Az Zuwaydah|31440|34381
|Bayt Jala|31715|35188
|Al Yamun|32486|35230
בנימינה-גבעת עדה/בנימינה|Binyamina-Givat Ada|32523|34945
ריינה/א רינה|Ar Rayna|32722|35316
|Tubas|32321|35370
מג'ד אל-כרום|Majd el Kurum|32921|35254
|Sur Bahir|31737|35233
ג'סר א-זרקא|Jisr ez Zarqa|32537|34913
|Bayt Sahur|31701|35226
מזכרת בתיה|Mazkeret Batya|31854|34846
מעלה עירון|Maale Iron|32554|35184
אכסאל/אכסל/כסלות תבור|Iksal|32682|35324
|Tarqumya|31576|35012
אבו סנאן|Abu Snan/Abu Sinan|32959|35172
כאבול/כבול|Kabul|32869|35212
לקיה|Laqiyya|31318|34859
אבן יהודה|Even Yehuda|32270|34888
|Yabad|32446|35168
עין מאהל/עין מהל|Ein Mahil|32723|35353
אעבלין/אבלים|Ibillin|32822|35193
פוריידיס/אל פרידיס/פארדיס/פרידיס|Furaydis|32597|34953
תל מונד|Tel Mond|32250|34917
נחף|Nahf|32933|35318
|Wadi al-Joz|31790|35237
אזור|Azor|32024|34806
ביתוניא|Baytunya|31897|35170
רכסים|Rekhasim|32750|35101
דיר אל-אסד|Deir el Asad|32936|35264
עספיא/חוסיפה|Isfiya|32718|35065
|Bayt Ummar|31623|35104
ג'ת/תל גת|Jatt|32398|35039
בית ג'ן|Beit Jann|32965|35377
|Anata|31809|35259
גבעת זאב|Givat Zeev|31861|35169
|Abu Dis|31762|35262
קרית עקרון|Kiryat Eqron|31861|34823
|Salfit|32084|35181
|Al Ubaydiyah|31717|35290
|Bayt Fajjar|31624|35155
|Shukat as Sufi|31260|34283
שגב-שלום/שקיב א סלם|Segev Shalom|31199|34840
דיר חנא|Deir Hanna|32862|35364
ירוחם|Yeruham/Yeroham|30988|34932
ג'לג'וליה|Jaljulya|32155|34954
כפר יסיף|Kfar Yasif|32955|35162
|Tammun|32283|35384
|Bayt Furik|32177|35335
|Attil|32369|35072
אפרת/אפרתה|Efrata|31653|35150
הרצליה פיתוח|Herzliya Pituah|32174|34803
בסמה|Basma|32529|35101
|Arrabah|32405|35202
בועיינה-נוג'ידאת|Buayna-Nujaydat|32810|35370
|Ad Dawhah|31699|35180
|Silat al Harithiyah|32508|35228
|Taffuh|31539|35050
חצור הגלילית|Hatsor HaGlilit|32982|35545
|Dayr al Ghusun|32352|35077
|Bayt Ula|31596|35030
|Khuzaah|31307|34361
|Al Khadir|31694|35167
אורנית|Oranit|32132|34991
עתלית|Atlit|32689|34942
כסרא-סמיע/כסרא סומיע|Kisra - Sumea|32973|35299
כוכב יאיר/כוכב יאיר-צור יגאל|Kokhav Yair|32226|35002
|Bayta al Fawqa|32143|35288
|Qaffin|32433|35083
מיתר|Meitar|31327|34939
|Jaba|32324|35221
בענה/אל-ביענה|Al-Bina|32930|35271
עילוט/עלוט|Ilut|32718|35260
דבוריה|Dabburiya|32693|35371
כוכב יעקב|Kokhav Yaaqov|31881|35244
|Dhannabah|32313|35041
|Ash Shuyukh|31570|35156
|Bidya|32115|35080
אלפי מנשה|Alfei Menasheh|32173|35012
|Bayt Awwa|31509|34949
זרזיר|Zarzir|32728|35214
בסמת טבעון|Basmat Tabun|32739|35157
בועינה/בעינה|Bueina|32806|35364
|Bayt Liqya|31870|35065
רמת ישי|Ramat Yishay|32701|35164
ראמה|Rama|32939|35366
|Azzun|32175|35058
קרני שומרון/גינות שומרון|Karney Shomron|32167|35083
|Aqraba|32125|35345
אבו גוש/אבו ע'וש|Abu Ghaush|31806|35109
חריש|Harish|32461|35044
עומר/עמר|Omer|31265|34848
|Asirah ash Shamaliyah|32251|35267
|Kafr Rai|32374|35155
|Qatanah|31834|35119
קצרין|Katzrin|32992|35691
|Anabta|32308|35117
ביר אל מכסור|Bir el Maksur|32777|35221
בית דגן|Bet Dagan|32002|34830
זמר|Zemer|32367|35033
|Qabalan|32102|35289
|Silwad|31976|35261
בני עיש|Bnei Ayish|31790|34759
שעב/שאב|Shaab|32890|35239
|Kharas|31615|35042
|Maythalun|32348|35274
טובא-זנגריה|Tuba Zangariya|32966|35593
|Dayr Dibwan|31911|35267
|Illar|32370|35107
ינוח ג'ת|Yanuah Jat|32980|35238
יאנוח-ג'ת|Yanuh-Jat|32985|35249
כפר חב"ד|Kfar Habad|31988|34852
|Bala|32334|35112
שלומי|Shlomi|33072|35145
ג'ולס|Julis|32943|35183
|Al Mughraqah|31466|34412
להבים|Lehavim|31373|34816
חורפיש/חרפיש|Hurfeish|33018|35348
ביר זית|Bir Zayt|31970|35194
|Nahhalin|31686|35121
|An Nasr|31281|34303
|Zatarah|31674|35257
|Biddu|31835|35149
|Jammain|32132|35204
|Dayr Samit|31521|34974
קריית יערים/כפר הנוער קרית יערים/קרית יערים-מוסד|Kiryat Yearim|31803|35102
|Az Zaytuniyah|31954|35162
|Silat az Zahr|32319|35184
צור יצחק|Tsur Itshak|32240|34998
בית אלעזרי|Bet Elazari|31844|34804
בית אל|Beit El|31942|35222
שבלי - אום אל-גנם/שבלי-אם אל-ע'נם|Shibli-Umm al-Ghanam|32684|35396
|Abasan al Jadidah|31342|34346
|Hablah|32165|34977
פרדסיה|Pardesiyya|32306|34909
|Hizma|31833|35263
פקיעין (בוקייעה)/אל-בוקיעה/בקיעה/פקיעין|Buqeia|32978|35334
עילבון|Eilabun|32837|35401
|Bayt Lid|32261|35132
ביר הדאג'|Bir Hadaj|31024|34709
|Birqin|32455|35261
|Bayt Kahil|31570|35065
אל סייד|AlSayid Tribe|31283|34915
חווארה|Huwara|32152|35257
|Awarta|32161|35284
|Husan|31709|35135
גבע בנימין|Geva Binyamin|31850|35274
|Dayr Abu Daif|32456|35362
כעבייה/כעבייה-טבאש-הג'אג'רה|Kaabiyya-Tabbash-Hajajra|32750|35184
כפר ורדים|Kfar Vradim|32994|35278
|Al Fukhkhari|31293|34331
|Bani Zayd|32039|35103
|Sinjil|32033|35265
|Jannatah|31670|35220
קיסריה|Caesarea|32519|34905
בת חפר|Bat Hefer|32333|35013
מצפה רמון|Mitzpe Ramon|30609|34801
|Kharbatha al Misbah|31885|35072
בית אריה|Bet Arye|32033|35050
|Bani Zayd ash Sharqiyah|32049|35166
|Ajjah|32361|35196
|Kafr ad Dik|32067|35083
|Kafr Dan|32479|35254
|Salim|32210|35330
|Az Zawiyah|32096|35040
|Siris|32328|35291
שבלי/שיבלי|Shibli|32694|35392
|Bir Nabala|31851|35204
|Qibyah|31977|35010
צור הדסה|Tsur Hadassa|31719|35097
|Al Judayyidah|32335|35301
זלפה|Zalafa|32551|35187
|Till|32201|35213
קדומים|Qedumim|32212|35158
טלמון|Talmon|31939|35135
|Wadi as Salqa|31400|34338
כפר אדומים/כפר אדמים|Kefar Adummim|31826|35336
|Nilin|31947|35020
|Al Jib|31852|35185
יבנאל|Yavneel|32706|35504
|Al Mazraah ash Sharqiyah|32000|35282
|Nuba|31609|35035
|Qusrah|32085|35330
|Bayt Ur at Tahta|31896|35082
כפר תבור|Kfar Tavor|32688|35420
עלי זהב|Alei Zahav|32072|35063
סאג'ור/סג'ור|Sajur|32943|35342
יד בנימין|Yad Binyamin|31797|34821
|Kafr Thulth|32153|35047
מוסמוס/מצמץ|Musmus|32545|35155
|Shuqba|31987|35040
|Baqah ash Sharqiyah|32410|35071
|Dayr Jarir|31966|35293
|Sanur|32356|35245
|Bartaah ash Sharqiyah|32473|35094
אום בטין|Umm Batin|31277|34882
|Battir|31719|35141
מקיבלה|Muqeibila|32514|35296
|Al Awja|31951|35468
סביון|Savyon|32050|34878
|Khirbat Abu Falah|32017|35301
|Bayt Anan|31851|35112
|Kafr al Labad|32300|35110
|Saffa|31906|35061
מזרעה/אל מזרעה|El Mazraa|32983|35098
תקוע|Tekoa|31654|35228
אלקנה|Elqana|32110|35032
|Rujayb|32191|35293
|Qarawat Bani Hasan|32126|35101
|Az Zababidah|32387|35324
|Dayr Istiya|32131|35140
|Bayt Surik|31824|35149
עמנואל|Immanuel|32161|35136
|Turmusayya|32035|35286
|Al Karmil|31423|35133
כפר ברא|Kafr Bara|32131|34971
|Al Jiftlik|32141|35487
|Anin|32503|35167
|Burqah|32302|35193
מתן|Matan|32159|34974
כוכב אבו אל-היג'א|Kaukab Abu el Hija|32832|35248
|Dayr Ballut|32066|35025
|Artas|31689|35187
|Kubar|31987|35158
|Bruqin|32072|35099
עין נקובא|Ein Naquba|31794|35121
|Bayt Dajan|32193|35371
|Dayr Abu Mashal|31999|35068
|Faqquah|32490|35402
אליכין|Elyakhin|32408|34924
|Khursa|31482|35017
|Kafr Qaddum|32222|35145
כפר כמא|Kafr Kamma|32722|35440
|Az Zaayyim|31789|35265
|Ar Rihiyah|31470|35078
סלאמה/סלמה|Salama|32893|35371
הר אדר|Har Adar|31828|35131
צור משה|Tsur Moshe|32298|34913
עוזייר/עזיר|Uzayr|32791|35325
|Rummanah|32525|35205
|Al Fandaqumiyah|32321|35203
|Ar Ramadin|31380|34912
|Jaba|31857|35259
|Jayyus|32201|35034
|Bayt Iba|32237|35210
פסוטה|Fassuta|33049|35309
אלון שבות|Alon shvut|31655|35126
ראש פינה/ראש פנה|Rosh Pinna|32969|35542
|Kifil Haris|32118|35157
ג'ש (גוש חלב)/גוש חלב/ג'יש|Jish|33022|35447
|Rammun|31933|35298
|Ibwayn|32031|35200
|Farun|32286|35023
|Zayta|32386|35051
עפרה|Ofra|31956|35260
|Sayda|32385|35119
|Al Ittihad|31976|35116
|Haris|32114|35142
|Ayn Yabrud|31949|35251
|Raba|32387|35383
|Baytin|31927|35241
|Talfit|32087|35291
|Kafr Malik|31988|35309
|Yatma|32109|35269
|Urif|32159|35222
|Sannirya|32129|35047
שייח' דנון/א שיח' דנון|Esh Sheikh Dannun|32994|35148
|Juhr ad Dik|31456|34437
תל קציר|Tel Qatsir|32705|35618
|Dura al Qar|31959|35227
אבטין|Ibtin|32761|35114
|Sabastiyah|32276|35199
|Sarrah|32210|35191
|Kharbatha Bani Harith|31945|35072
|Rantis|32028|35019
|Bayt Imrin|32293|35216
חשמונאים|Hashmonaim|31930|35022
|Umm an Nasr|31561|34519
כפר מצר|Kafr Misr|32645|35421
|Bayt Sira|31888|35046
מעיליא/מעליא|Miilya|33028|35256
נופית|Nofit|32760|35148
דיר שרף|Dayr Sharaf|32253|35189
גבעת ברנר|Givat Brenner|31867|34801
|Qarawat Bani Zayd|32055|35129
גן נר|Gan Ner|32529|35337
מבוא חורון|Mevo Horon|31849|35036
כפר האורנים/כפר הארנים|Kfar HaOranim|31920|35037
רבבה|Revava|32119|35129
|Azmut|32223|35310
סולם/שונם|Sulam|32606|35334
ע'ג'ר/אל ע'גיר/ר'ג'ר|Ghajar|33271|35623
|Talluzah|32271|35295
|Al-Kum|31531|34961
|Bayt Maqdum|31535|34972
|Sartah|32104|35092
שימשית/שמשית|Shimshit|32733|35247
אלעזר|Elazar|31660|35143
|Burin|32185|35250
לפיד|Lapid|31918|35032
גני מודיעין|Ganei Modiin|31929|35017
|Kafr Jammal|32226|35043
ניצן/נצן|Nizzan|31739|34630
|Al Badhan|32259|35332
מצפה יריחו|Mizpe Yeriho|31817|35394
|Hajjah|32204|35131
|Al Lubban ash Sharqiyah|32070|35240
|Kafr Qallil|32194|35283
|Jalbun|32460|35415
|Qaryut|32070|35294
|Al Burj|31436|34917
|Kufayrit|32444|35202
|Fahmah|32383|35179
|Immatin|32192|35158
|Asirah al Qibliyah|32178|35216
|Al Mughayyir|32019|35348
נעורה|Naura|32614|35392
|Tayasir|32340|35396
נוה דניאל|Neve Daniel|31677|35144
|Aynabus|32147|35245
|Nazlat Isa|32416|35059
עץ אפרים|Ez Efrayim|32120|35047
|An Nazlah|31533|34483
אחוזת ברק/אחזת ברק|Ahuzzat Baraq|32643|35338
|Jit|32214|35171
|Atarah|32001|35205
|Burqah|31897|35254
|As Sawiyah|32085|35258
|Rabud|31439|35016
|Yasid|32297|35278
|Nayot|31796|35245
מרכז שפירא|Merkaz Shapira|31699|34709
בית השמונאי/בית חשמונאי|Bet Hashmonay|31890|34917
|Dayr al Hatab|32217|35321
|Misliyah|32386|35288
יקיר|Yaqqir|32150|35115
תפרח|Tifrah|31327|34677
|Al Mughayyir|32422|35385
|Shufah|32276|35081
|Duma|32056|35367
|Khallat ad Dar|31497|35114
נעלה|Naale|31962|35066
|Marda|32114|35195
|Al Araqa|32471|35200
|Bayt Amrah|31450|35050
|Ras Atiyah|32158|34991
|At Taybah|32515|35186
נוף איילון|Nof Ayalon|31871|34991
|Majdal Bani Fadil|32084|35364
כוכב השחר|Kokhav HaShahar|31960|35349
שתולים|Shtulim|31774|34684
|Dayr as Sudan|32032|35148
עין קיניא/עין קניה|Ein Quniya|33238|35731
|Zayta Jammain|32137|35186
|Bazzaryah|32308|35166
|Jinsafut|32179|35130
ברקת|Bareqet|32018|34944
בית יצחק שער חפר|Bet Yitshaq Shaar Hefer|32335|34891
|Zububah|32543|35223
|Rafat|31871|35192
מעגלים|Magalim|31397|34600
|Al Rashaydeh|31753|35347
|Al Judayrah|31856|35197
|Abud|32016|35068
חספין|Hispin|32845|35793
הושעיה|Hoshaya|32759|35294
גבעת אבני|Givat Avni|32775|35438
רומת אל-הייב/רומת היב|Rumat al-Hayb|32777|35305
|Dayr Ibzi|31917|35121
|Ramin|32285|35150
מעגן מיכאל|Maagan Mikhael|32555|34916
|Al Jalamah|32508|35313
חרבת אבו תלול|Khirbat Abu Tulul|31142|34914
חרבת מיסר/מיסר|Meisir|32444|35041
|Al Qubaybah|31839|35137
|Mashah|32108|35051
כפר ויתקין|Kefar Vitqin|32380|34875
|Arranah|32497|35323
מדרשת בן גוריון|Midreshet Ben-Gurion|30852|34783
|Jalqamus|32425|35364
גבעת אלה|Givat Ela|32723|35245
|Rafat|32078|35044
מגדל|Migdal|32839|35502
נורדיה|Nordiyya|32315|34896
כפר שמריהו|Kfar Shmaryahu|32185|34821
|Ash Shaykh Sad|31737|35257
שעלבים|Shaalvim|31870|34987
איכתאבא|Iktabah|32327|35053
|Dayr Qiddis|31949|35044
פדואל|Peduel|32062|35053
עדי|Adi|32785|35173
שער אפרים|Shaar Efrayim|32291|34998
אחיעזר|Ahiezer|31981|34872
פסגות|Pesagot|31899|35224
|Al Majd|31481|34951
|As Surrah|31471|34999
ניין|Nayn|32630|35349
|Dayr al Asal al Fawqa|31468|34938
|Zawata|32246|35226
|Anzah|32359|35220
|Al Musaddar|31411|34378
טייבה (בעמק)/א טיבה/טיבה|Taiyiba|32604|35444
ברקן|Barqan|32109|35112
אבן שמואל|Even Shemuel|31576|34763
נחלים|Nehalim|32060|34911
נילי|Nili|31964|35049
|Bayt Inun|31559|35124
|Azun Atme|32122|35020
|Madama|32186|35231
|Bayt Iksa|31817|35179
יסוד המעלה|Yesud HaMaala|33059|35608
כרמי יוסף|Karme Yosef|31848|34920
|Ash Shuhada|32429|35271
|Kafr Ayn|32048|35120
נען|Naan|31883|34858
בית זית|Bet Zayit|31782|35162
|Jifna|31962|35213
|Qusin|32238|35183
עראמשה/ערמשה/ערב אל-ערמשה|Aramsha|33087|35227
|Bilin|31928|35072
בית יצחק|Bet Yitshaq|32328|34889
|Jammalah|31972|35093
סנדלה/צנדלה|Sandala|32522|35324
|Ras Karkar|31942|35108
|Imrish|31469|35008
|Bayt Duqqu|31859|35131
יצהר|Yizhar|32167|35239
|Baqat al Hatab|32204|35114
יגור|Yagur|32743|35078
מטולה|Metula|33279|35579
גשר הזיו|Gesher HaZiv|33040|35112
|Bardalah|32386|35481
קדרון|Qidron|31814|34797
|Yasuf|32108|35238
עין שריד|Ein Sarid|32274|34934
|Usarin|32125|35310
כפר הס|Kfar Hess|32247|34936
|Mirkah|32396|35238
הר גילה/הר גלה|Har Gillo|31721|35172
שדה עוזיהו|Sde Uziyyahu|31750|34683
|An Nassariyah|32236|35387
קידר/קדר|Qedar|31754|35311
|Ayn Arik|31906|35143
בת עין|Bat Ain|31658|35103
|An Naqurah|32265|35201
|Shuyukh al Arrub|31617|35144
עין ורד|Ein Vered|32267|34933
אפיקים|Afiqim|32681|35577
תל עדשים|Tel Adashim|32657|35302
כפר סירקין|Kfar Syrkin|32078|34923
|An Nazlah ash Sharqiyah|32411|35109
עזריקם|Azriqam|31751|34699
כמאנה|Kammana|32913|35349
מורשת|Moreshet|32825|35232
נחושה|Nehusha|31631|34953
חלמיש (נווה צוף)/חלמיש/נוה צוף|Hallamish|32004|35124
שדה ורבורג|Sde Warburg|32204|34907
חמאם/חמם|Hamam|32830|35490
|Jurat ash Shamah|31651|35170
מעלה מכמש|Maale Mikhmas|31880|35305
|Mikhmas|31872|35276
כפר הרא"ה|Kfar HaRoe|32392|34912
רשפון|Rishpon|32203|34823
|Al Lubban al Gharbi|32035|35039
גבעת יערים|Givat Yearim|31787|35092
גילת|Gilat|31328|34652
דולב|Dolev|31926|35134
|Kafr Abbush|32224|35085
|Arab ar Rashaydah|31571|35232
|At Taybah|31954|35300
|Bayt Qad|32470|35356
בני ראם|Bne Reem|31770|34791
נס הרים|Nes Harim|31745|35057
בית קמה|Bet Qama|31447|34762
מכמורת/מכמרת|Mikhmoret|32405|34871
|Az Zubaydat|32173|35530
כמון|Kammon|32912|35360
|Wadi Rahhal|31665|35167
עין בוקק|En Boqeq|31199|35363
מאור|Maor|32423|35005
יקנעם (מושבה)/יקנעם|Yoqneam|32655|35114
|Khallat an Numan|31717|35242
|Khallat Hamamah|31722|35192
ניר גלים|Nir Gallim|31825|34683
|Khallat al Mayyah|31442|35143
מנשית זבדה/מנשייה זבדה|Manshiyet Zabda|32707|35193
|Jurish|32102|35322
|Abu Qashsh|31949|35184
|Budrus|31967|34994
אודים|Udim|32265|34845
עלמון/ענתות|Almon|31832|35297
אחיסמך|Ahisamakh|31935|34907
טל שחר|Tal Shahar|31805|34903
כפר מנחם|Kfar Menahem|31731|34835
|Karmah|31452|35027
מצליח|Matsliah|31907|34871
כפר ראש הנקרה|Kfar Rosh HaNiqra|33086|35116
|Farkhah|32069|35153
נווה ירק|Nevve Yaraq|32132|34924
|At Tirah|31870|35127
מזור|Mazor|32051|34923
מגדים|Megadim|32726|34962
חיננית/חננית|Hinnanit|32480|35174
חמד|Hemed|32016|34843
אורה|Ora|31755|35156
בוסתן הגליל/בסתן הגליל|Bustan HaGalil|32951|35083
|Marah Rabbah|31634|35187
שפיים|Shefayim|32217|34825
סוסיא/סוסיה|Suseya|31391|35114
חרות|Herut|32240|34916
באר גנים|Beer Ganim|31700|34610
תמרת|Timrat|32703|35223
|Bir al Basha|32420|35230
באר טוביה|Beer Toviyya|31735|34724
צופית|Tsofit|32194|34920
ניר צבי|Nir Tsevi|31953|34864
|Al Midyah|31936|35005
ברכיה|Berekhya|31669|34626
משמר העמק|Mishmar HaEmeq|32610|35143
בית השטה/בית השיטה|Bet HaShitta|32552|35439
כפר בילו|Kfar Bilu|31877|34821
ביצרון/בצרון|Bizzaron|31794|34728
|Al Hilah|31475|35107
עין ראפה/עין רפה|Ein Rafa|31790|35115
עין המפרץ|En HaMifrats|32903|35096
בית חלקיה|Bet Hilqiyya|31793|34810
שורש/שרש|Shoresh|31797|35065
מעלה אפרים|Maale Efrayim|32071|35399
אשתאול|Eshtaol|31781|35010
איתמר|Itamar|32175|35309
שדה נחמיה|Sde Nehemya|33188|35624
מבועים|Mabbuim|31450|34655
פוריה/נוה עובד/פוריה - נוה עובד|Poriyya|32744|35539
גבעות בר|Givot Bar|31356|34755
|An Nuwayimah|31892|35435
|Ajjul|32022|35180
מסילת ציון/מסלת ציון|Mesillat Tsiyyon|31802|35011
|Bayt Tamar|31679|35240
בצרה|Batsra|32214|34877
רומאנה/רמנה|Rummana|32789|35311
מוצא עלית|Motsa Illit|31794|35158
יפעת|Yifat|32677|35223
גמזו|Gimzo|31928|34942
שבי ציון|Shave Tsiyyon|32981|35083
טירת יהודה|Tirat Yehuda|32014|34934
גבע כרמל|Geva Karmel|32663|34956
|Al Buqah|31542|35143
אלישמע|Elishama|32152|34928
דריג'את|Drijat|31301|35076
ינון|Yinnon|31742|34782
רינתיה/רנתיה|Rinnatya|32044|34928
ריחניה|Rihaniya|33049|35488
כפר נטר|Kfar Netter|32273|34873
סלעית|Salit|32243|35053
כפר חטים|Kfar Hittim|32800|35503
טל אל|Tal El|32928|35181
נהורה|Nehora|31623|34704
גבעת חיים (איחוד)/גבעת חיים/גבעת חיים אחוד|Givat Hayyim Ihud|32398|34932
בית עריף|Bet Arif|31996|34935
בני דרור|Bne Dror|32261|34902
|Qalandiya|31863|35208
מצובה|Matsuva|33064|35158
חולדה/חלדה|Hulda|31832|34882
פוריה עלית|Poria Illit|32732|35546
חגור|Hagor|32139|34947
רמות מנשה|Ramot Menashe|32597|35057
|An Nabi Ilyas|32185|35018
נווה ימין|Nevve Yamin|32172|34939
|Wadi Fukin|31707|35104
כפר עציון|Kefar Ezyon|31650|35117
עין אילה|En Ayyala|32629|34945
|Al Janiyah|31938|35121
ערוגות|Arugot|31735|34770
|Al Attarah|32326|35164
|Ayn al Bayda|32381|35508
כפר ורבורג|Kfar Warburg|31719|34724
בארותיים|Beerotayim|32321|34983
מגל|Maggal|32385|35037
תראבין א-צאנע/תרבין א-צאנע (יישוב)|Tirabin al-Sana|31345|34739
עין יעקב|En Yaaqov|33010|35231
בורגתה|Burgata|32326|34962
חוסן/חסן|Hosen|32999|35298
אילת השחר|Ayyelet HaShahar|33023|35577
|Qalqas|31492|35095
בן זכאי|Ben Zakkay|31856|34727
|Qirah|32122|35172
עולש/עלש|Olesh|32332|34986
רמת הכובש|Ramat HaKovesh|32218|34938
|Kafr Qud|32457|35226
זכריה|Zekharya|31709|34945
יד רמב"ם|Yad Rambam|31900|34900
|Udalah|32154|35276
עצמון-שגב/שגב/עצמון|Atsmon Segev|32866|35252
אלון הגליל|Allon HaGalil|32758|35221
אום אל-קוטוף/אם אל קטוף|Umm el Qutuf|32467|35058
בית עזרא|Bet Ezra|31736|34656
ראש צורים|Rosh Zurim|31668|35126
ניצני עוז/נצני עוז/נצני עז|Nizzane Oz|32306|35004
בית חורון|Beit Horon|31876|35130
|Bayt Hasan|32238|35404
|Kafr Sur|32244|35064
שדה יעקב|Sde Yaaqov|32690|35139
סתריה|Sitriyya|31892|34844
רמת השופט|Ramat HaShofet|32612|35096
צרופה|Tsrufa|32648|34947
שדות ים|Sdot Yam|32492|34892
רגבה|Regba|32977|35099
הרדוף|Harduf|32763|35175
אחיטוב|Ahituv|32389|34991
יובלים|Yuvallim|32878|35270
ברוכין|Bruchin|32082|35090
גילון|Gilon|32904|35235
רשפים|Reshafim|32481|35476
עמינדב|Amminadav|31752|35147
בחן|Bahan|32351|35019
ירחיב|Yarhiv|32152|34968
שריגים (לי-און)/לי און/שריגים|Li On|31677|34935
|Khallat Salih|31420|35115
רביבים|Revivim|31044|34722
בית אלפא|Bet Alfa|32516|35431
בר יוחאי|Bar Yohay|32998|35448
מצפה אבי"ב|Mitspe Aviv|32839|35199
|Kafr Zibad|32226|35072
מולדת|Moledet|32587|35440
גבעון החדשה|Givon HaHadasha|31849|35161
|Al Fasayil|32025|35444
זיתן|Zetan|31975|34889
משען|Mashen|31658|34623
הזורעים|HaZorim|32748|35503
משמרת|Mishmeret|32228|34918
רקפת|Raqqefet|32855|35265
כברי|Kabri|33021|35150
כוכב מיכאל/כוכב מיכאל שבל|Kokhav Michael Sobell|31628|34669
בארי|Beeri|31424|34492
גבעתי|Givati|31733|34680
|Bayt Wazan|32231|35216
בית יהושע|Bet Yehoshua|32259|34864
צלפון|Tselafon|31805|34932
|Al Hashimiyah|32464|35219
עתניאל|Otniel|31439|35029
כפר פינס|Kfar Pines|32483|35003
מנחמיה|Menahemya|32663|35555
באר אורה|Beer Ora|29710|34987
אילון|Elon|33063|35220
מצפה נטופה|Mitspe Netofa|32802|35387
עין דור|En Dor|32657|35416
משמרות|Mishmarot|32488|34986
מפלסים|Mefallesim|31501|34564
כרמי צור|Karme Zur|31610|35102
תל יצחק|Tel Yitshaq|32253|34870
להבות חביבה|Lahavot Haviva|32395|35010
שדה חמד/שדי חמד|Sde Hemed|32160|34943
בית גמליאל|Bet Gamliel|31856|34762
בית רבן|Bet Rabban|31817|34729
|Surda|31937|35203
בית גוברין/בית גברין|Bet Guvrin|31613|34896
רמת יוחנן|Ramat Yohanan|32793|35122
דבירה|Dvira|31412|34825
גבעת חיים (מאוחד)/גבעת חיים מאחד|Givat Hayyim Meuhad|32392|34931
משמר הנגב|Mishmar HaNegev|31364|34719
אשדות יעקב אחוד|Ashdot Yaaqov Ihud|32658|35581
ישרש|Yashresh|31915|34849
|Al Maniyah|31619|35221
|Bayt Amin|32131|35021
עשרת|Aseret|31825|34747
תלמי יחיאל|Talme Yehiel|31752|34763
נבטים|Nevatim|31224|34881
אלוני אבא/אלון אבא|Allone Abba|32729|35171
|Al Aqrabaniyah|32252|35378
גאליה|Gealya|31884|34766
גן יאשיה|Gan Yoshiyya|32349|34994
|Tiinnik|32520|35220
ניר עציון|Nir Etsyon|32699|34991
מירון|Meron|32986|35440
אמונים|Emunim|31744|34675
|Umm at Tut|32432|35344
רם און|Ram On|32528|35259
ציפורי/צפורי|Tsippori|32745|35280
חרב לאת|Herev Leet|32401|34916
שקד|Shaked|32474|35169
צפריה|Tsafriyya|32004|34856
גיאה|Gea|31627|34603
נגבה|Negba|31662|34683
יד חנה|Yad Hanna|32326|35007
גאלים|Geullim|32300|34945
ביריה|Biriyya|32978|35500
מבוא ביתר|Mevo Betar|31722|35107
דפנה|Dafna|33230|35638
אשחר|Eshhar|32886|35301
נוב|Nov|32833|35783
|Bayt ar Rush al Fawqa|31452|34926
קבוצת יבנה|Qvutsat Yavne|31816|34721
בני עטרות|Bne Atarot|32024|34913
מעונה|Meona|33016|35261
חנתון/חנתן|Hannaton|32784|35244
גנות הדר|Gannot Hadar|32322|34902
נווה אילן|Neve Ilan|31809|35080
קריית נטפים|Kiryat Netafim|32117|35112
כפר שמואל|Kfar Shmuel|31890|34932
תושיה|Tushiyya|31433|34541
ברור חיל|Beror Hayil|31558|34647
|Ar Ramah|32359|35171
נווה זיו|Neve Ziv|33027|35184
משמר דוד|Mishmar David|31823|34901
פטיש|Pattish|31328|34559
תרום|Tarum|31783|34981
תלמי אלעזר|Talme Elazar|32446|34977
כפר מונש|Kfar Monash|32347|34916
ינוב|Yanuv|32306|34950
|Zabdah|32451|35130
|Umm Salmunah|31645|35167
גבת|Gvat|32676|35212
גן שמואל|Gan Shmuel|32449|34952
הסוללים|HaSolelim|32751|35237
נהלל|Nahalal|32690|35196
שבי שומרון|Shave Shomeron|32264|35185
|An Nazlah al Gharbiyah|32403|35085
תלמים|Telamim|31565|34672
קורנית|Qoranit|32844|35253
נירית|Nirit|32147|34986
|Al Jarushiyah|32347|35050
חניאל|Hanniel|32333|34951
שמיר|Shamir|33166|35660
העגן|HaOgen|32362|34924
עין כרמל|En Karmel|32677|34953
שפיר|Shafir|31697|34730
יגל|Yagel|31988|34880
בית חרות|Beit Herut|32376|34874
הזורע|HaZorea|32646|35118
כפר חושן/ספסופה|Kfar Hoshen|33012|35438
|Turah al Gharbiyah|32469|35152
בית חנניה|Bet Hananya|32529|34926
גבעת כח|Givat Koah|32031|34937
בני דרום|Bne Darom|31820|34692
|Iskaka|32104|35225
להבות הבשן|Lahavot HaBashan|33141|35647
אחיהוד|Ahihud|32908|35171
נתיב העשרה|Netiv HaAsara|31572|34540
|Qila Zayta|31553|35121
עין אל אסד|Ein el Asad|32940|35400
|Dayr Ghazalah|32496|35351
שריד|Sarid|32663|35225
אדרת|Adderet|31661|34996
שחר|Shahar|31619|34724
בית מאיר|Bet Meir|31794|35037
|Hatta|31619|35024
ניר ישראל|Nir Yisrael|31688|34638
כפר אחים|Kfar Ahim|31745|34757
בית רימון/בית רמון|Bet Rimmon|32781|35328
חדיד|Hadid|31968|34934
אביעזר|Aviezer|31682|35018
מטע|Matta|31718|35061
גבעת השלשה|Givat HaShlosha|32099|34922
בן שמן/בן שמן-מושב|Ben Shemen|31953|34922
המעפיל|HaMapil|32378|34983
כפר מסריק|Kfar Masaryk|32890|35099
|Dayr Nizam|32003|35114
יסעור|Yasur|32900|35166
חגלה|Hogla|32388|34928
עין צורים|En Zurim|31695|34719
בית שקמה|Bet Shiqma|31636|34606
דלתון|Dalton|33016|35489
מנוף|Manof|32854|35236
עין השופט|En HaShofet|32595|35100
מסלול|Maslul|31325|34591
סער|Saar|33030|35109
החותרים|HaHotrim|32752|34957
כפר ביאליק|Kfar Bialik|32821|35088
סעד|Saad|31471|34535
|Bayt Ur al Fawqa|31885|35115
זיקים|Ziqim|31607|34522
נווה מיכאל/רוגלית|Nevve Mikhael|31673|35009
עברון|Evron|32996|35101
בית הגדי|Bet HaGaddi|31425|34606
|Kafr Laqif|32183|35091
חרוצים|Harutsim|32228|34865
|Aslah|32173|35036
דורות|Dorot|31506|34646
|Sikkah|31492|34943
|Umm Lasafa|31436|35156
עין החורש|En HaHoresh|32386|34940
|Zif|31467|35137
|Shabtin|31973|35050
עינת|Enat|32083|34939
בית הלוי|Bet HaLevi|32353|34930
אביגדור|Avigdor|31711|34744
גבעת ישעיהו|Givat Yeshayahu|31671|34945
יציץ|Yatsits|31864|34861
אביאל|Aviel|32533|34994
שובל|Shoval|31413|34744
הגושרים|HaGoshrim|33221|35623
געש|Gaash|32229|34824
תלמי יפה|Talme Yafe|31617|34613
עזר|Ezer|31737|34671
דליה|Daliyya|32590|35073
שכניה|Shekhanya|32849|35247
רבדים|Revadim|31773|34817
מענית|Maanit|32456|35029
|Ayn ad Duyuk al Fawqa|31887|35427
משמר הירדן|Mishmar HaYarden|33005|35600
חד נס|Had Nes|32931|35637
שדה אליעזר|Sde Eliezer|33046|35565
שדה נחום|Sde Nahum|32527|35482
עין העמק|En HaEmeq|32630|35084
|Ayn Qiniya|31927|35150
|Umm ad Daraj|31445|35201
|Arabbunah|32511|35363
מישר|Meshar|31816|34753
מדרך עוז|Midrakh Oz|32596|35159
מעלה החמשה|Maale HaHamisha|31818|35111
|Al Masarah|31655|35179
בקוע|Beqoa|31829|34926
|Ad Dayrat|31444|35164
לוטם/לטם|Lotem|32883|35357
תמורים|Timmorim|31715|34761
בטחה|Bitha|31334|34634
בית הלל|Bet Hillel|33209|35607
חופית|Hofit|32386|34874
חוסנייה/אל חוסנייה/חוסיניה/חסיניה|Huseiniya|32900|35321
ישעי|Yishi|31751|34967
שילת|Shilat|31919|35018
יקום|Yaqum|32249|34843
אור הנר|Or HaNer|31557|34602
מעין ברוך|Mayan Barukh|33241|35608
כפר בלום|Kfar Blum|33172|35610
בן עמי|Ben Ammi|33007|35126
|Wadi an Nis|31654|35162
|Az Zawiyah|32376|35232
|Iraq Burin|32201|35242
שדה משה|Sde Moshe|31611|34802
בת הדר|Bat Hadar|31648|34597
|Kurzah|31441|35000
מזרע|Mizra|32650|35286
חניתה|Hanita|33087|35174
כפר סאלד|Kfar Szold|33195|35658
|Saffarin|32262|35110
יערה|Yaara|33068|35187
מעין צבי|Mayan Tsvi|32569|34941
כפר בן נון|Kfar Bin Nun|31862|34948
כליל|Kelil|32985|35201
|Al Funduq|32191|35137
דן|Dan|33240|35653
בית נקופה|Bet Neqofa|31805|35126
|Badiw al Muarrajat|31925|35318
עין יהב|En Yahav|30658|35237
שער העמקים|Shaar HaAmaqim|32723|35111
יד מרדכי|Yad Mordekhay|31589|34558
|Sir|32363|35315
יכיני|Yakhini|31483|34599
חפצי בה|Heftsi Bah|32518|35426
|Jiljiliya|32030|35223
גבעת ניל"י|Givat Nili|32548|35041
אבן ספיר|Even Sappir|31763|35134
יחיעם|Yehiam|32996|35221
ניר דוד/תל עמל|Nir David|32504|35457
חבת ציון|Hibbat Tsiyyon|32397|34912
ניר בנים|Nir Banim|31672|34755
נחליאל|Nahliel|31974|35140
ניר יפה|Nir Yafe|32570|35246
מירב|Merav|32452|35424
זכר דב/משגב דב|Misgav Dov|31819|34740
תקומה|Tequma|31450|34578
כפר עזה|Kfar Azza|31484|34533
יטבתה|Yotvata|29895|35061
סגולה|Segula|31671|34780
נחלה|Nahala|31659|34794
|Arab al Jahalin|31759|35285
אלישיב|Elyashiv|32381|34909
אפק|Afeq|32839|35128
|Izbat Salman|32142|34998
בית קשת|Bet Qeshet|32719|35395
היוגב|HaYogev|32612|35204
רמת צבי|Ramat Tsvi|32592|35414
|Marj Najah|32185|35539
רמת מגשימים|Ramat Magshimim|32845|35807
|Wadi ash Shajinah|31471|35032
רנן|Rannen|31338|34601
דחי/א דהי/דהי|Ed Dahi|32621|35344
גיניגר/גניגר|Ginnegar|32664|35258
|Ayn Sinya|31971|35228
חולתה|Hulata|33051|35609
מרום גולן|Marom Golan|33132|35777
משואות יצחק|Massuot Yitshaq|31703|34691
|Nazlat ash Shaykh Zayd|32462|35175
|Bayt Ijza|31847|35152
שובה|Shuva|31451|34544
שדה אליהו|Sde Eliyyahu|32439|35513
יעד|Yaad|32879|35242
רוחמה|Ruhama|31497|34706
כינרת (קבוצה)/כנרת קבוצה|Kinneret Kvutsa|32713|35561
|Al Kaabinah (Tajammu Badawi)|31807|35328
שדה יצחק|Sde Yizhaq|32405|34993
נחשולים|Nahsholim|32614|34920
ניר עקיבה|Nir Aqiva|31470|34646
כינרת (מושבה)/כנרת מושבה|Kinneret Moshava|32723|35565
|Al Buwayrah|31488|35117
שדמות דבורה|Shadmot Dvora|32698|35437
עמיר|Amir|33179|35621
נוה מבטח|Neve Mivtah|31806|34740
עין גב|En Gev|32783|35639
מגן שאול|Magen Shaul|32521|35308
|Marah Maalla|31649|35175
הדר עם|Hadar Am|32350|34900
דגניה ב/דגניה בית|Deganya Bet|32700|35575
בר גיורה|Bar Giyyora|31730|35073
כפר גלעדי|Kfar Giladi|33242|35575
שאר ישוב|Shear Yashuv|33230|35648
עבדון|Avdon|33048|35180
שדה צבי|Sde Zevi|31449|34713
|Bir Awnah|31720|35178
מרחביה/מרחביה - קבוץ|Merhavya|32605|35307
ארז|Erez|31560|34567
שואבה|Shoeva|31799|35078
נתיב הל"ה|Netiv HaLamed He|31688|34983
תדהר|Tidhar|31379|34630
עצם|Otsem|31637|34704
חצור אשדוד|Hatsor Ashdod|31772|34721
אשבול|Eshbol|31447|34667
אליפלט|Elifelet|32947|35548
כפר מרדכי|Kfar Mordekhay|31830|34757
עין הוד|En Hod|32700|34983
רס עלי|Ras Ali|32773|35155
יובל|Yuval|33246|35597
|Yabrud|31973|35245
|Farata|32191|35166
|Hadb al Alqah|31456|34995
ניר יצחק|Nir Yitshaq|31237|34357
|Falamyah|32225|35023
צובה|Tzova|31784|35119
בית עוזיאל|Bet Uziel|31870|34905
זמרת|Zimrat|31448|34554
|Tarramah|31481|35033
גבים|Gevim|31508|34599
נאות מרדכי|Neot Mordekhay|33160|35597
חצבה|Hatseva|30769|35280
כפר קיש|Kfar Kisch|32667|35448
מנוחה|Menuha|31657|34777
גבע|Geva|32566|35371
משמר השרון|Mishmar HaSharon|32357|34904
חוקוק|Hukok|32879|35496
ניר עם|Niram|31520|34580
נחשון|Nahshon|31831|34955
עין גדי|En Gedi|31452|35384
בית ניר|Bet Nir|31647|34874
|Burham|31990|35174
|Umm Safa|32009|35165
עין הנצי"ב|En HaNetsiv|32472|35500
|Al Buwayb|31464|35152
נחם|Naham|31767|35004
|Khashm ad Daraj|31416|35239
פרוד|Parod|32932|35433
שדה דוד|Sde Dawid|31576|34684
שדמה|Shdema|31834|34744
ניר משה|Nir Moshe|31478|34632
שדה אילן|Sde Ilan|32749|35422
נופך/נפך|Nofekh|32044|34921
שניר|Snir|33242|35678
גינוסר/גנוסר|Ginnosar|32847|35523
שדה יואב|Sde Yoav|31646|34677
נגה|Nogah|31625|34695
שמרת|Shomrat|32952|35095
גן שלמה/קבוצת שילר|Gan Shlomo|31879|34800
בית זרע|Bet Zera|32689|35574
שער מנשה|Shaar Menashe|32450|35016
אור הגנוז|Or HaGanuz|33005|35447
שרונה|Sharona|32725|35467
|Khallat al Luzah|31674|35203
יפתח|Yiftah|33129|35552
אשלים|Ashalim|30964|34699
שוקדה|Shoqeda|31422|34524
ברוש|Berosh|31371|34634
|Arab al Furayjat|31356|34921
פעמי תש"ז|Paame Tashaz|31439|34695
תל יוסף|Tel Yosef|32556|35399
זבדיאל|Zavdiel|31658|34761
חפץ חיים|Hafets Hayyim|31788|34800
מכמנים|Mikhmannim|32906|35326
משמר אילון|Mishmar Ayyalon|31871|34941
ניר אליהו|Nir Eliyyahu|32197|34949
יזרעאל|Yizreel|32563|35320
ברקאי|Barqay|32476|35030
רמות|Ramot|32851|35667
רווחה|Revaha|31650|34733
|Umm Dar|32457|35137
ניר ח"ן|Nir Hen|31609|34715
|Dayr al Asal at Tahta|31473|34945
אחוזם/אחזם|Ahuzzam|31554|34770
עין עירון|En Iron|32484|35009
אשדות יעקב מאחד|Ashdot Yaaqov Meuhad|32663|35584
שער הגולן|Shaar HaGolan|32687|35604
טללים|Telalim|30993|34770
בית חנן|Bet Hanan|31934|34773
הררית|Hararit|32846|35368
|Ath Thaghrah|32330|35390
אלומה|Alumma|31652|34743
רתמים|Retamim|31055|34690
|Ar Ras|32251|35062
איל|Eyal|32212|34979
אושה|Usha|32795|35115
גליל ים|Gelil Yam|32157|34831
כפר רופין|Kfar Ruppin|32459|35557
תלמי בילו|Talme Bilu|31438|34645
דגניה א/דגניה אלף|Deganya Alef|32707|35575
בלפוריה|Balfouriyya|32630|35297
עגור|Agur|31698|34912
כרכום/כרכם|Karkom|32930|35608
|An Nabi Salih|32016|35124
כרם בן זמרה|Kerem Ben Zimra|33038|35468
זנוח|Zanoah|31732|35000
רמת דוד|Ramat David|32679|35202
פדויים|Peduyim|31327|34612
שורשים/שרשים|Shorashim|32893|35260
אלונים|Allonim|32721|35144
עדנים|Adanim|32139|34908
דמיידה/א דמידה|Ed Dumeida|32815|35227
|Umm al Khayr|31425|35196
יתד|Yated|31206|34328
שושנת העמקים|Shoshannat HaAmaqim|32354|34857
שלוה|Shalva|31565|34769
|Al Khuljan|32454|35144
אורים|Urim|31304|34523
שקף|Sheqef|31517|34938
מג'דל שמס|Majdal Shams|33267|35770
קריית ארבע|Kiryat Arba|31526|35119
עלי|Eli|32075|35264
שילה|Shilo|32052|35296
עראבה|Arraba|32851|35338
בוקעתא|Buqata|33202|35779
שערי תקווה|Shaarei Tikva|32119|35026
מסעדה|Masade|33233|35755
אלון מורה|Elon Moreh|32234|35332
נוקדים|Nokdim|31645|35243
צופים|Tzufim|32200|35010
הר ברכה|Har Brakha|32193|35265
אבני חפץ|Avnei Hefetz|32280|35075
קציר|Katzir|32488|35103
עלמה|Alma|33053|35500
אל-רום|El Rom|33180|35768
אורטל|Ortal|33085|35755
עין זיוון|Ein Zivan|33096|35800
קשת|Keshet|32980|35810
גלעד (אבן יצחק)|Gilad|32557|35077
אליעד|Eliad|32797|35731
תומר|Tomer|32022|35440
רביד|Ravid|32855|35465
רחוב|Rehov|32452|35490
גת (קיבוץ)|Gat|31628|34795
נווה אטיב|Neve Ativ|33262|35741
בית לחם הגלילית|Bethlehem of Galilee|32736|35189
אלמוג|Almog|31790|35460
קליה|Kalya|31750|35466
נאות הכיכר|Neot HaKikar|30930|35380
עין תמר|Ein Tamar|30940|35370
ספיר|Sapir|30610|35185
פארן|Paran|30360|35150
לוטן|Lotan|29986|35088
גרופית|Grofit|29940|35062
קטורה|Ketura|29968|35060
אליפז|Elifaz|29795|35010`;
  const all = DATA.split("\n").map(r => { const [h, e, a, o] = r.split("|"); return { he: h ? h.split("/") : [], en: e.split("/"), ll: [a / 1000, o / 1000] }; });
  // כתיב מלא וחסר, קרית וקריית, tz ו-ts, q ו-k: אותו חיפוש
  const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[^א-תa-z0-9]+/g, m => /[\s\-()/]/.test(m) ? " " : "").trim()
    .replace(/יי/g, "י").replace(/וו/g, "ו").replace(/q/g, "k").replace(/t[sz]/g, "z").replace(/ch|kh/g, "h").replace(/w/g, "v").replace(/y/g, "i").replace(/([a-z])\1+/g, "$1").replace(/(^| )beit?(?= )/g, "$1bet").replace(/c/g, "k");
  const lax = s => s.replace(/([א-ת])[וי]+(?=[א-ת])/g, "$1"), squash = s => s.replace(/ /g, "");
  for (const t of all) { t.k = [...t.he, ...t.en].map(norm); t.g = new Set(t.he.filter(h => /^[^\s-]{1,3}'/.test(h) && norm(h).length < 4).map(norm)); } // ג'ת אינה גת: שם קצר עם גרש הוא רק הצעה
  // מדרג: שם מלא, תחילת השם, תחילת מילה, ואז אותו דבר בלי ו' ו-י' באמצע
  const score = (k, q) => k === q || squash(k) === squash(q) ? 0 : k.startsWith(q) || squash(k).startsWith(squash(q)) ? 1 : k.includes(" " + q) ? 2 : 9;
  // שני מקומות באותו שם: הצפוני והדרומי מסומנים, אחרת אי אפשר לדעת על מי לוחצים
  const twin = new Map(); for (const t of all) for (const n of new Set([t.en[0], t.he[0] || t.en[0]])) twin.set(n, [...(twin.get(n) || []), t]);
  const name = t => { const n = S.lang === "en" ? t.en[0] : t.he[0] || t.en[0], o = twin.get(n).find(x => x !== t); return !o ? n : `${n} (${o.ll[0] < t.ll[0] ? S.lang === "en" ? "north" : "צפון" : S.lang === "en" ? "south" : "דרום"})`; };
  function find(text, max = 6) {
    const q = norm(text), l = lax(q); if (!squash(q)) return [];
    return all.map((t, i) => { let s = 9; for (const k of t.k) { s = Math.min(s, Math.max(score(k, q), t.g.has(k) && !/['׳’]/.test(text) ? 3 : 0)); if (s > 3 && l.length > 1) { const x = score(lax(k), l); if (x < 9) s = Math.min(s, 3 + x); } } return [s, i]; })
      .filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, max).map(([s, i]) => ({ n: name(all[i]), ll: all[i].ll, exact: s === 0, loose: s > 2 })); // loose: שם דומה, לא מה שהוקלד
  }
  const tx = (he, en) => S.lang === "en" ? en : he;
  // מחליף רשימת בחירה בשדה חיפוש. הרשימה המקורית נשארת מוסתרת, כי קוד אחר ממלא אותה
  function mount(sel, pick) {
    if (!sel || document.getElementById(sel.id + "-q")) return;
    const q = Object.assign(document.createElement("input"), { type: "search", id: sel.id + "-q", className: "town-q", autocomplete: "off", enterKeyHint: "search", maxLength: 40 });
    const box = Object.assign(document.createElement("div"), { className: "town-box" }), list = Object.assign(document.createElement("ul"), { className: "town-list", hidden: true }),
      say = Object.assign(document.createElement("p"), { className: "hint", tabIndex: -1 }), had = document.activeElement === sel;
    const by = document.createElement("small"), byText = () => { by.innerHTML = `${tx("רשימת היישובים:", "Town list:")} <a href="https://www.geonames.org" target="_blank" rel="noopener">GeoNames</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>`; }; by.className = "town-by"; byText();
    say.setAttribute("role", "status"); say.id = sel.id + "-say"; q.setAttribute("aria-describedby", say.id);
    let hits = [];
    const clear = () => { hits = []; list.hidden = true; list.textContent = ""; };
    const draw = () => {
      hits = find(q.value); list.textContent = ""; list.hidden = !hits.length;
      hits.forEach((h, i) => { const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.dataset.i = i; b.dir = "auto"; b.textContent = h.n; li.append(b); list.append(li); });
      say.textContent = !q.value.trim() ? "" : hits.length ? hits[0].loose ? tx("לא מצאנו בדיוק. אולי התכוונת ל:", "No exact match. Did you mean:") : hits.length === 1 ? tx("נמצא יישוב אחד", "1 place found") : tx(`נמצאו ${hits.length} יישובים`, `${hits.length} places found`) : tx("לא מצאנו. אפשר לנסות יישוב קרוב.", "Nothing found. Try a town nearby.");
    };
    const choose = h => { if (!h) return; clear(); q.value = h.n; say.textContent = tx("המיקום נקבע: ", "Location set: ") + h.n; say.focus({ preventScroll: true }); if (pick(h.ll) === false) say.textContent = ""; };
    q.addEventListener("input", draw);
    q.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); if (hits[0]?.exact && !hits[1]?.exact) choose(hits[0]); else list.querySelector("button")?.focus(); } // Enter קובע רק שם מלא אחד: שם דומה יכול להיות במרחק 100 ק"מ
      else if (e.key === "ArrowDown" && hits.length) { e.preventDefault(); list.querySelector("button").focus(); } });
    list.addEventListener("keydown", e => { const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0; if (!d) return; e.preventDefault(); const b = [...list.querySelectorAll("button")]; (b[b.indexOf(document.activeElement) + d] || (d < 0 ? q : b[0])).focus(); });
    list.addEventListener("click", e => choose(hits[+e.target.closest("button")?.dataset.i]));
    document.addEventListener("change", e => { if (e.target.id === "lang") { q.value = say.textContent = ""; clear(); setTimeout(byText); } }, true); // שפה חדשה: בלי שאריות בשפה הקודמת
    sel.before(q); sel.hidden = true; box.append(say, list, by); (sel.closest("label") || sel).after(box);
    if (had) q.focus({ preventScroll: true });
  }
  if (typeof document !== "undefined") document.head.append(Object.assign(document.createElement("style"), { textContent: ".town-q{flex:1;min-width:0;max-width:60%;min-height:48px;font:inherit;padding:0 12px;border:1px solid var(--field-line);border-radius:var(--r-sm);background:var(--bg);color:inherit}.welcome-city .town-q{display:block;width:100%;max-width:none;box-sizing:border-box;margin-top:4px}select[hidden]{display:none!important}[hidden]+.town-box{display:none}.town-list{list-style:none;margin:0 0 8px;padding:0;display:grid;gap:4px}.town-list button{width:100%;min-height:48px;text-align:start;padding:0 14px;font-weight:600}.town-box .hint{margin:4px 0;outline:0}.town-box .hint:empty{display:none}.town-by{display:block;margin:0;font-size:var(--fs-1);color:var(--muted)}.town-by a{display:inline-block;min-width:44px;padding:15px 4px;color:inherit;text-align:center}#settings .town-by{margin-inline:16px}" }));
  window.skyTowns = { find, mount, all };
})();
