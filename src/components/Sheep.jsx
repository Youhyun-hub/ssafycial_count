import { sheepUrl } from '../lib/sheep'

// 장식용 캐릭터라 스크린리더에는 읽히지 않게 한다. motion으로 움직임 종류를 고른다.
export default function Sheep({ variant = 'hello', size = 96, motion = 'wobble', className = '' }) {
  return <img className={`sheep ${motion} ${className}`} src={sheepUrl(variant)} style={{ height: size }} alt="" draggable="false" />
}
