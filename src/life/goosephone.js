import {msg} from '../locale.js'

// Mr. Goose, the interviewer who answers a real phone. His line runs on its own server: see phone/.
// Fill in both once that server is up, for example {number: '+1 226 555 0123', page: 'https://...'}.
// While either is empty the game does not mention him.
export const LINE = {number: '', page: ''}

export function goosePhone({number, page} = LINE) {
  if (!/^\+\d[\d ]{8,18}$/.test(number) || !/^https:\/\/[\w.-]+\/?$/.test(page)) return ''
  return `<div class="goose-line"><b>${msg("开口练：打给鹅面试官")}</b>
    <p>${msg("一通真的电话，全英文，约五分钟，问三道题。他会追问，也会打断你。挂断前他会给你一个六位数字码，用来看反馈。")}</p>
    <a class="dial" href="tel:${number.replaceAll(' ', '')}">${number}</a>
    <a href="${page}" target="_blank" rel="noopener noreferrer">${msg("看反馈 ↗")}</a>
    <small>${msg("他是 AI，不是真的雇主。你说的话会转成文字，交给 AI 服务来回答。通话费按你的手机套餐算。")}</small></div>`
}
