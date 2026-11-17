// 양 캐릭터 이미지. 원본 스티커 시트에서 배경을 지운 투명 이미지다.
import hello from '../assets/sheep/hello.webp'
import search from '../assets/sheep/search.webp'
import peek from '../assets/sheep/peek.webp'
import star from '../assets/sheep/star.webp'
import cheer from '../assets/sheep/cheer.webp'
import think from '../assets/sheep/think.webp'
import book from '../assets/sheep/book.webp'
import sleepy from '../assets/sheep/sleepy.webp'
import heart from '../assets/sheep/heart.webp'
import sweat from '../assets/sheep/sweat.webp'
import todo from '../assets/sheep/todo.webp'
import king from '../assets/sheep/king.webp'
import back from '../assets/sheep/back.webp'
import relax from '../assets/sheep/relax.webp'
import head from '../assets/sheep/head.webp'

const images = { hello, search, peek, star, cheer, think, book, sleepy, heart, sweat, todo, king, back, relax, head }

export function sheepUrl(variant = 'hello') {
  return images[variant] ?? images.hello
}
