// The phone interviewer stays out of the game until his line is fully set up.
import assert from 'node:assert/strict'
import {LINE, goosePhone} from '../src/life/goosephone.js'

const number = '+1 226 555 0123', page = 'https://goose.example.com'
const card = goosePhone({number, page})
assert.match(card, /href="tel:\+12265550123"/)
assert.match(card, /href="https:\/\/goose\.example\.com" target="_blank" rel="noopener noreferrer"/)

for (const line of [{number: '', page: ''}, {number, page: ''}, {number: '', page}, {number: '226 555 0123', page},
  {number, page: 'http://goose.example.com'}, {number, page: 'https://goose.example.com/" onclick="x'}]) assert.equal(goosePhone(line), '', JSON.stringify(line))

if (LINE.number || LINE.page) assert.notEqual(goosePhone(), '', 'LINE in src/life/goosephone.js is only half set up, or is mistyped')
