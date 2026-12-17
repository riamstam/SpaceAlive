import {networkInterfaces} from 'node:os'
import {BlockList} from 'node:net'
import {randomBytes} from 'node:crypto'
import qrcode from 'qrcode-generator'

const privateLAN = new BlockList()
privateLAN.addSubnet('10.0.0.0', 8)
privateLAN.addSubnet('172.16.0.0', 12)
privateLAN.addSubnet('192.168.0.0', 16)

export function pair(port, interfaces = networkInterfaces()) {
  for (const [name, addresses] of Object.entries(interfaces)) {
    if (!/^(en\d+|en[opsx]\w+|eth\d+|wl\w+|(?:Wi-Fi|WLAN|Ethernet|以太网|无线局域网)(?: \d+)?)$/.test(name)) continue
    for (const {family, internal, address, cidr} of addresses) {
      if (internal || family !== 'IPv4' || !cidr || !privateLAN.check(address)) continue
      const neighbours = new BlockList()
      neighbours.addSubnet(address, Number(cidr.split('/')[1]))
      const key = randomBytes(24).toString('base64url')
      const host = address + ':' + port
      const url = 'http://' + host + '/remote#' + key
      const code = qrcode(0, 'M')
      code.addData(url)
      code.make()
      return {address, host, key, url, qr:code.createDataURL(6),
        allows: ip => privateLAN.check(ip) && neighbours.check(ip)}
    }
  }
  throw Error('No private LAN interface. Use npm start for local control.')
}
