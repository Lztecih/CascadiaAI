const tileCodes = `MMb MMe MMe MMh MMh FFb FFb FFe FFf FFf
PPe PPe PPf PPs PPs WWf WWf WWh WWs WWs
RRb RRb RRh RRh RRs FPbe FPbf FPef FPes FPfs
FPsef FRbs FReb FReh FRfb FRfs FRhef FWbf FWbs FWeh
FWes FWfh FWseh MFbf MFef MFfeb MFhb MFhe MFheb MPbs
MPes MPfeb MPhe MPhf MPsbf MWbs MWef MWeh MWfbh MWhs
MWseb PReh PRes PRfb PRfbh PRfh PRsbf PWef PWes PWfh
PWsef PWsh PWshf RMbe RMhb RMhe RMsb RMsbh RMsh WRfh
WRfs WRhb WRsb WRsbh WRsh`.split(/\s+/)
const starters = [
  [["MMMMMM", "b", [0, 1]], ["FWWWFF", "ehf", [0, 0]], ["RRPPPR", "bs", [1, 0]]],
  [["RRRRRR", "s", [0, 1]], ["PFFFPP", "bes", [0, 0]], ["MMWWWM", "hf", [1, 0]]],
  [["PPPPPP", "f", [0, 1]], ["WRRRWW", "shf", [0, 0]], ["FFMMMF", "be", [1, 0]]],
  [["FFFFFF", "e", [0, 1]], ["MRRRMM", "beh", [0, 0]], ["WWPPPW", "sf", [1, 0]]],
  [["WWWWWW", "h", [0, 1]], ["RFFFRR", "esh", [0, 0]], ["PPMMMP", "bf", [1, 0]]]
]
