import { describe, expect, it } from 'vitest'
import { looksOf, usernameIn } from '@fairgarden/members/lib/username'

/**
 * Names, and the username each makes. The id service makes them, and reads
 * addresses with a function of its own (`usernameIn` in its lib/username.ts),
 * so its tests have the same list: what is typed on the left leads to the same
 * there and here.
 */
const BOTH_READ: Record<string, string> = {
  // Latin letters lose their marks, and those that are more than a mark are written out.
  'Maya O.': 'maya-o',
  ' maya  o ': 'maya-o',
  maya_o: 'maya-o',
  'María José': 'maria-jose',
  'Ñ. Ruiz': 'n-ruiz',
  'O’Neil D\'Arcy': 'oneil-darcy',
  'Ka‘iulani': 'kaiulani',
  'Anne-Marie Saint-Hilaire': 'anne-marie-saint-hilaire',
  'Renée Desròches': 'renee-desroches',
  'Gwo Jozèf': 'gwo-jozef',
  'Łukasz Żółć': 'lukasz-zolc',
  'Jürgen Groß': 'jurgen-gross',
  'Niccolò D’Angelo': 'niccolo-dangelo',
  'İpek Işık': 'ipek-isik',
  'Øystein Åsen': 'oystein-asen',
  'Þórður Æsir': 'thordur-aesir',
  'Đặng Thị Hồng': 'dang-thi-hong',
  'J. R. R. Tolkien': 'j-r-r-tolkien',
  'Ortiz, Maya “May”': 'ortiz-maya-may',
  // Other scripts are as they are written.
  'Алёна Й.': 'алёна-й',
  'Т. ШЕВЧЕНКО': 'т-шевченко',
  'Дар’я': 'даря',
  李伟: '李伟',
  '陳 大文': '陳-大文',
  '김 민지': '김-민지',
  田中さくら: '田中さくら',
  'ジョン・スミス': 'ジョン-スミス',
  'محمد علی': 'محمد-علی',
  'فاطمة الزهراء': 'فاطمة-الزهراء',
  'মায়া রহমান': 'মায়া-রহমান',
  'মোঃ রহিম': 'মোঃ-রহিম',
  'प्रिया शर्मा': 'प्रिया-शर्मा',
  'สมชาย น้ำ': 'สมชาย-น้ำ',
  'Ζωή Σίσυφος': 'ζωή-σίσυφος',
  'נועה כהן': 'נועה-כהן',
  // Letters and marks that few keyboards have, and what is there and is not seen.
  'Kaʻiulani': 'kaiulani',
  'Oʻtkir': 'otkir',
  'ʿAlī': 'ali',
  'Ənvər': 'anvar',
  'Ɛfua Ɔkɔ': 'efua-oko',
  'ｍａｙａ　ｏ': 'maya-o',
  'Ива́н': 'иван',
  'مُحَمَّد': 'محمد',
  'محـمد': 'محمد',
  'علی\u200cرضا': 'علیرضا',
  'র\u200d্যাচেল': 'র্যাচেল',
  '阿里木·买买提': '阿里木-买买提',
}

/**
 * What somebody types, and the name as it is written, where a keyboard or a
 * habit has another letter for the same: by what they look like, one leads to
 * the other. The id service's tests have this list as well. Each of the
 * languages there are is here; in those not of the first lines, what is read
 * is the same already.
 */
const TYPED: readonly (readonly [typed: string, written: string])[] = [
  // Russian without the dots of ё, or the breve of й.
  ...[['федор-с', 'Фёдор С.'], ['алена', 'Алёна'], ['Семен', 'Семён'], ['андреи', 'Андрей']] as const,
  // Arabic without the hamza, with one final letter for the other.
  ...[['احمد', 'أحمد'], ['اسلام', 'إسلام'], ['ادم', 'آدم'], ['فاطمه', 'فاطمة'], ['موسي', 'موسى'], ['علي', 'على'], ['لوي', 'لؤي'], ['هاني', 'هانئ']] as const,
  // Urdu on an Arabic keyboard, and Arabic on one for Urdu.
  ...[['علي', 'علی'], ['كامران', 'کامران'], ['زهره', 'زہرہ'], ['فاطمة', 'فاطمہ'], ['شیخ', 'شيخ'], ['ہند', 'هند']] as const,
  // Bengali and Korean, with a letter taken apart.
  ...[['\u09af\u09bcাসির', '\u09dfাসির'], ['김민지'.normalize('NFD'), '김민지']] as const,
  // Chinese, with a space as wide as a letter.
  ...[['李　小龙', '李·小龙'], ['陳　大文', '陳 大文']] as const,
  // Without the marks of English, German, Spanish, French, Haitian Creole, Italian and Polish.
  ...[['oneil', 'O’Neil'], ['jurgen-gross', 'Jürgen Groß'], ['maria-nunez', 'María Núñez'], ['francoise', 'Françoise'], ['jozef', 'Jozèf'], ['niccolo', 'Niccolò'], ['lukasz-zolc', 'Łukasz Żółć']] as const,
]

/** Every letter that looks like another here, by which: all that `looksOf` has ever said of them, here and in the id service, and the words over it say why that can't change. */
const LOOKS: Record<string, string> = {
  a: 'άαаӑӓἀἁἂἃἄἅἆἇὰᾀᾁᾂᾃᾄᾅᾆᾇᾰᾱᾲᾳᾴᾶᾷ',
  c: 'с',
  d: 'ԁ',
  e: 'έεеѐёӗἐἑἒἓἔἕὲ',
  h: 'һ',
  i: 'ΐίιϊіїἰἱἲἳἴἵἶἷὶῐῑῒῖῗ',
  j: 'ϳј',
  k: 'κкќ',
  l: 'ӏ',
  m: 'м',
  n: 'ήηἠἡἢἣἤἥἦἧὴᾐᾑᾒᾓᾔᾕᾖᾗῂῃῄῆῇ',
  o: 'οόоӧὀὁὂὃὄὅὸ',
  p: 'ρрῤῥ',
  q: 'ԛ',
  r: 'гѓ',
  s: 'ѕ',
  t: 'τт',
  u: 'ΰυϋύὐὑὒὓὔὕὖὗὺῠῡῢῦῧ',
  v: 'νѵѷ',
  w: 'ωώԝὠὡὢὣὤὥὦὧὼᾠᾡᾢᾣᾤᾥᾦᾧῲῳῴῶῷ',
  x: 'χх',
  y: 'γуўӯӱӳ',
  σ: 'ς',
  и: 'йѝӣӥ',
  ж: 'ӂӝ',
  ә: 'ӛ',
  з: 'ӟ',
  ө: 'ӫ',
  э: 'ӭ',
  ч: 'ӵ',
  ы: 'ӹ',
  ا: 'آأإٱ',
  و: 'ؤ',
  ی: 'ئىيې',
  ہ: 'ةهھۀۂۃە',
  ک: 'ك',
  ے: 'ۓ',
  ヘ: 'へ',
  ベ: 'べ',
  ペ: 'ぺ',
  リ: 'り',
  工: 'エ',
  力: 'カ',
  夕: 'タ',
  卜: 'ト',
  二: 'ニ',
  又: 'ヌ',
  八: 'ハ',
  口: 'ロ',
  一: 'ー',
}

describe('a username that somebody typed', () => {
  it('is whose name it is, however they typed it', () => {
    for (const [name, username] of Object.entries(BOTH_READ)) {
      for (const typed of [name, username, username.toUpperCase(), encodeURIComponent(username), encodeURIComponent(username).toLowerCase(), username.normalize('NFD'), encodeURIComponent(name)]) {
        expect(usernameIn(typed), typed).toBe(username)
      }
    }
    for (const typed of ['maya-o', 'Maya-O', 'MAYA O.', 'maya_o', 'Mäya-Ó', 'maya%2Do', '--maya--o-']) expect(usernameIn(typed)).toBe('maya-o')
  })

  it('is nobody’s with a digit in it, or in two scripts: neither is left out as it is of a name', () => {
    for (const none of ['maya-o2', 'maya-2', 'maya-李', 'm\u0430ya', '%E0%A4%A', '%zz', 'maya-o%zz', '', '-', '...', 'x'.repeat(5000)]) expect(usernameIn(none), none).toBeUndefined()
  })
})

describe('what a username looks like', () => {
  it('leads from what somebody types to the name as it is written', () => {
    for (const [typed, written] of TYPED) {
      expect(usernameIn(typed), typed).toBeDefined()
      expect(looksOf(usernameIn(typed)!), typed).toBe(looksOf(usernameIn(written)!))
    }
  })

  it('is what it always was, letter by letter: a name that was somebody’s is only known by that', () => {
    const looks: Record<string, string> = {}
    for (let at = 0; at <= 0x10ffff; at += 1) {
      const letter = String.fromCodePoint(at)
      // One that can be in a username.
      if (!/\p{L}/u.test(letter) || usernameIn(letter) !== letter) continue
      const other = looksOf(letter)
      if (other !== letter) looks[other] = (looks[other] ?? '') + letter
    }
    expect(looks).toEqual(LOOKS)
    // As a Latin one only where all of it can be: a word is not half in another alphabet.
    for (const [username, other] of [['сосо', 'coco'], ['соня-с', 'соня-с'], ['ан-на', 'ан-на'], ['ηρω', 'npw'], ['ноль', 'ноль']]) expect(looksOf(username), username).toBe(other)
  })
})
