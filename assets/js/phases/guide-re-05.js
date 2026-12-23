/* ==========================================================================
   Research Engineering · Chapter 5 · Capstone: A Research Repository — demos
   Pipeline Cache Lab, Incremental Margin Explorer and Note Audit, on 97
   year-on-year changes in revenue and operating income from the 10-K
   filings of six companies (SEC XBRL company facts, fiscal 2009 to 2026).
   The engine is a port of the capstone's analysis.py and report.py,
   checked against them case by case.
   ========================================================================== */
(function () {
  "use strict";

  var DATA = {"runs":{"hash":[{"title":"nothing changed","steps":[["verify","skip",""],["filings","skip",""],["panel","skip",""],["analyze","skip",""],["figure","skip",""],["note","skip",""],["audit","skip",""]],"end":["ok",[]]},{"title":"the raw file saved again, same bytes","steps":[["verify","skip",""],["filings","skip",""],["panel","skip",""],["analyze","skip",""],["figure","skip",""],["note","skip",""],["audit","skip",""]],"end":["ok",[]]},{"title":"a comment added to src/data.py","steps":[["verify","run","code, parameters or inputs changed"],["filings","run","code, parameters or inputs changed"],["panel","run","code, parameters or inputs changed"],["analyze","skip",""],["figure","skip",""],["note","skip",""],["audit","skip",""]],"end":["ok",[]]},{"title":"the bootstrap seed changed from 5 to 6","steps":[["verify","skip",""],["filings","skip",""],["panel","skip",""],["analyze","run","code, parameters or inputs changed"],["figure","run","code, parameters or inputs changed"],["note","run","code, parameters or inputs changed"],["audit","run","code, parameters or inputs changed"]],"end":["ok",[]]},{"title":"a number in build/note.md edited by hand","steps":[["verify","skip",""],["filings","skip",""],["panel","skip",""],["analyze","skip",""],["figure","skip",""],["note","run","output build/note.md changed since it was built"],["audit","skip",""]],"end":["ok",[]]},{"title":"build/figure.svg deleted","steps":[["verify","skip",""],["filings","skip",""],["panel","skip",""],["analyze","skip",""],["figure","run","output build/figure.svg missing"],["note","skip",""],["audit","skip",""]],"end":["ok",[]]},{"title":"one figure in the raw snapshot changed","steps":[],"end":["stop","re.json does not match the manifest: sha256 90113b963abc..., expected e22a4ddda0fd..."]}],"planted":[{"title":"nothing changed","steps":[["verify","skip",""],["filings","skip",""],["panel","skip",""],["analyze","skip",""],["figure","skip",""],["note","skip",""],["audit","skip",""]],"end":["ok",[]]},{"title":"the raw file saved again, same bytes","steps":[["verify","skip",""],["filings","skip",""],["panel","skip",""],["analyze","skip",""],["figure","skip",""],["note","skip",""],["audit","skip",""]],"end":["ok",[]]},{"title":"a comment added to src/data.py","steps":[["verify","run","code, parameters or inputs changed"],["filings","run","code, parameters or inputs changed"],["panel","run","code, parameters or inputs changed"],["analyze","skip",""],["figure","skip",""],["note","skip",""],["audit","skip",""]],"end":["ok",[]]},{"title":"the bootstrap seed changed from 5 to 6","steps":[["verify","skip",""],["filings","skip",""],["panel","skip",""],["analyze","skip",""],["figure","skip",""],["note","skip",""],["audit","skip",""]],"end":["ok",["figure.svg","note.md","results.json"]]},{"title":"a number in build/note.md edited by hand","steps":[["verify","skip",""],["filings","skip",""],["panel","skip",""],["analyze","skip",""],["figure","skip",""],["note","run","output build/note.md changed since it was built"],["audit","skip",""]],"end":["ok",[]]},{"title":"build/figure.svg deleted","steps":[["verify","skip",""],["filings","skip",""],["panel","skip",""],["analyze","skip",""],["figure","run","output build/figure.svg missing"],["note","skip",""],["audit","skip",""]],"end":["ok",[]]},{"title":"one figure in the raw snapshot changed","steps":[],"end":["stop","re.json does not match the manifest: sha256 90113b963abc..., expected e22a4ddda0fd..."]}],"mtime":[{"title":"nothing changed","steps":[["verify","skip",""],["filings","skip",""],["panel","skip",""],["analyze","skip",""],["figure","skip",""],["note","skip",""],["audit","skip",""]],"end":["ok",[]]},{"title":"the raw file saved again, same bytes","steps":[["verify","run","data/raw/re.json is newer than the outputs"],["filings","run","data/raw/re.json is newer than the outputs"],["panel","run","build/filings.json is newer than the outputs"],["analyze","run","build/panel.json is newer than the outputs"],["figure","run","build/results.json is newer than the outputs"],["note","run","build/results.json is newer than the outputs"],["audit","run","build/note.md is newer than the outputs"]],"end":["ok",[]]},{"title":"a comment added to src/data.py","steps":[["verify","run","src/data.py is newer than the outputs"],["filings","run","build/verified.json is newer than the outputs"],["panel","run","build/filings.json is newer than the outputs"],["analyze","run","build/panel.json is newer than the outputs"],["figure","run","build/results.json is newer than the outputs"],["note","run","build/results.json is newer than the outputs"],["audit","run","build/note.md is newer than the outputs"]],"end":["ok",[]]},{"title":"the bootstrap seed changed from 5 to 6","steps":[["verify","skip",""],["filings","skip",""],["panel","skip",""],["analyze","skip",""],["figure","skip",""],["note","skip",""],["audit","skip",""]],"end":["ok",["figure.svg","note.md","results.json"]]},{"title":"a number in build/note.md edited by hand","steps":[["verify","skip",""],["filings","skip",""],["panel","skip",""],["analyze","skip",""],["figure","skip",""],["note","skip",""]],"end":["stop","the note states numbers that no result supports: 3.0"]},{"title":"build/figure.svg deleted","steps":[["verify","skip",""],["filings","skip",""],["panel","skip",""],["analyze","skip",""],["figure","run","output build/figure.svg missing"],["note","skip",""],["audit","skip",""]],"end":["ok",[]]},{"title":"one figure in the raw snapshot changed","steps":[],"end":["stop","re.json does not match the manifest: sha256 90113b963abc..., expected e22a4ddda0fd..."]}]},"panel":[{"co":"costco","latest":[71422.0,77946.0,1777.0,2077.0],"same":[71422.0,77946.0,1777.0,2077.0],"year":2010},{"co":"costco","first":[77946.0,88915.0,2077.0,2439.0],"latest":[77946.0,88915.0,2077.0,2439.0],"same":[77946.0,88915.0,2077.0,2439.0],"year":2011},{"co":"costco","first":[88915.0,99137.0,2439.0,2759.0],"latest":[88915.0,99137.0,2439.0,2759.0],"same":[88915.0,99137.0,2439.0,2759.0],"year":2012},{"co":"costco","first":[99137.0,105156.0,2759.0,3053.0],"latest":[99137.0,105156.0,2759.0,3053.0],"same":[99137.0,105156.0,2759.0,3053.0],"year":2013},{"co":"costco","first":[105156.0,112640.0,3053.0,3220.0],"latest":[105156.0,112640.0,3053.0,3220.0],"same":[105156.0,112640.0,3053.0,3220.0],"year":2014},{"co":"costco","first":[112640.0,116199.0,3220.0,3624.0],"latest":[112640.0,116199.0,3220.0,3624.0],"same":[112640.0,116199.0,3220.0,3624.0],"year":2015},{"co":"costco","first":[116199.0,118719.0,3624.0,3672.0],"latest":[116199.0,118719.0,3624.0,3672.0],"same":[116199.0,118719.0,3624.0,3672.0],"year":2016},{"co":"costco","first":[118719.0,129025.0,3672.0,4111.0],"latest":[118719.0,129025.0,3672.0,4111.0],"same":[118719.0,129025.0,3672.0,4111.0],"year":2017},{"co":"costco","first":[129025.0,141576.0,4111.0,4480.0],"latest":[129025.0,141576.0,4111.0,4480.0],"same":[129025.0,141576.0,4111.0,4480.0],"year":2018},{"co":"costco","first":[141576.0,152703.0,4480.0,4737.0],"latest":[141576.0,152703.0,4480.0,4737.0],"same":[141576.0,152703.0,4480.0,4737.0],"year":2019},{"co":"costco","first":[152703.0,166761.0,4737.0,5435.0],"latest":[152703.0,166761.0,4737.0,5435.0],"same":[152703.0,166761.0,4737.0,5435.0],"year":2020},{"co":"costco","first":[166761.0,195929.0,5435.0,6708.0],"latest":[166761.0,195929.0,5435.0,6708.0],"same":[166761.0,195929.0,5435.0,6708.0],"year":2021},{"co":"costco","first":[195929.0,226954.0,6708.0,7793.0],"latest":[195929.0,226954.0,6708.0,7793.0],"same":[195929.0,226954.0,6708.0,7793.0],"year":2022},{"co":"costco","first":[226954.0,242290.0,7793.0,8114.0],"latest":[226954.0,242290.0,7793.0,8114.0],"same":[226954.0,242290.0,7793.0,8114.0],"year":2023},{"co":"costco","first":[242290.0,254453.0,8114.0,9285.0],"latest":[242290.0,254453.0,8114.0,9285.0],"same":[242290.0,254453.0,8114.0,9285.0],"year":2024},{"co":"costco","first":[254453.0,275235.0,9285.0,10383.0],"latest":[254453.0,275235.0,9285.0,10383.0],"same":[254453.0,275235.0,9285.0,10383.0],"year":2025},{"co":"costco","first":[275235.0,303154.0,10383.0,11685.0],"latest":[275235.0,303154.0,10383.0,11685.0],"same":[275235.0,303154.0,10383.0,11685.0],"year":2026},{"co":"adobe","latest":[3579.889,2945.853,1028.271,690.513],"same":[3579.889,2945.853,1028.271,690.513],"year":2009},{"co":"adobe","first":[2945.853,3800.0,690.513,993.074],"latest":[2945.853,3800.0,690.513,993.074],"same":[2945.853,3800.0,690.513,993.074],"year":2010},{"co":"adobe","first":[3800.0,4216.258,993.074,1099.299],"latest":[3800.0,4216.258,993.074,1099.299],"same":[3800.0,4216.258,993.074,1099.299],"year":2011},{"co":"adobe","first":[4216.258,4403.677,1099.299,1180.191],"latest":[4216.258,4403.677,1099.299,1180.191],"same":[4216.258,4403.677,1099.299,1180.191],"year":2012},{"co":"adobe","first":[4403.677,4055.24,1180.191,422.723],"latest":[4403.677,4055.24,1180.191,422.723],"same":[4403.677,4055.24,1180.191,422.723],"year":2013},{"co":"adobe","first":[4055.24,4147.065,422.723,412.685],"latest":[4055.24,4147.065,422.723,412.685],"same":[4055.24,4147.065,422.723,412.685],"year":2014},{"co":"adobe","first":[4147.065,4795.511,412.685,903.095],"latest":[4147.065,4795.511,412.685,903.095],"same":[4147.065,4795.511,412.685,903.095],"year":2015},{"co":"adobe","first":[4795.511,5854.43,903.095,1493.602],"latest":[4795.511,5854.43,903.095,1493.602],"same":[4795.511,5854.43,903.095,1493.602],"year":2016},{"co":"adobe","first":[5854.43,7301.505,1493.602,2168.095],"latest":[5854.43,7301.505,1493.602,2168.095],"same":[5854.43,7301.505,1493.602,2168.095],"year":2017},{"co":"adobe","first":[7301.505,9030.008,2168.095,2840.369],"latest":[7301.505,9030.0,2168.095,2840.0],"same":[7301.505,9030.008,2168.095,2840.369],"year":2018},{"co":"adobe","first":[9030.008,11171.297,2840.369,3268.121],"latest":[9030.0,11171.0,2840.0,3268.0],"same":[9030.008,11171.297,2840.369,3268.121],"year":2019},{"co":"adobe","first":[11171.297,12868.0,3268.121,4237.0],"latest":[11171.0,12868.0,3268.0,4237.0],"same":[11171.0,12868.0,3268.0,4237.0],"year":2020},{"co":"adobe","first":[12868.0,15785.0,4237.0,5802.0],"latest":[12868.0,15785.0,4237.0,5802.0],"same":[12868.0,15785.0,4237.0,5802.0],"year":2021},{"co":"adobe","first":[15785.0,17606.0,5802.0,6098.0],"latest":[15785.0,17606.0,5802.0,6098.0],"same":[15785.0,17606.0,5802.0,6098.0],"year":2022},{"co":"adobe","first":[17606.0,19409.0,6098.0,6650.0],"latest":[17606.0,19409.0,6098.0,6650.0],"same":[17606.0,19409.0,6098.0,6650.0],"year":2023},{"co":"adobe","first":[19409.0,21505.0,6650.0,6741.0],"latest":[19409.0,21505.0,6650.0,6741.0],"same":[19409.0,21505.0,6650.0,6741.0],"year":2024},{"co":"adobe","first":[21505.0,23769.0,6741.0,8706.0],"latest":[21505.0,23769.0,6741.0,8706.0],"same":[21505.0,23769.0,6741.0,8706.0],"year":2025},{"co":"cme","latest":[2561.0,2612.8,1582.2,1589.1],"same":[2561.0,2612.8,1582.2,1589.1],"year":2009},{"co":"cme","first":[2612.8,3003.7,1589.1,1831.1],"latest":[2612.8,3003.7,1589.1,1831.1],"same":[2612.8,3003.7,1589.1,1831.1],"year":2010},{"co":"cme","first":[3003.7,3280.6,1831.1,2021.1],"latest":[3003.7,3280.6,1831.1,2021.1],"same":[3003.7,3280.6,1831.1,2021.1],"year":2011},{"co":"cme","first":[3280.6,2914.6,2021.1,1692.0],"latest":[3280.6,2914.6,2021.1,1692.0],"same":[3280.6,2914.6,2021.1,1692.0],"year":2012},{"co":"cme","first":[2914.6,2936.3,1692.0,1637.0],"latest":[2914.6,2936.3,1692.0,1637.0],"same":[2914.6,2936.3,1692.0,1637.0],"year":2013},{"co":"cme","first":[2936.3,3112.5,1637.0,1768.4],"latest":[2936.3,3112.5,1637.0,1768.4],"same":[2936.3,3112.5,1637.0,1768.4],"year":2014},{"co":"cme","first":[3112.5,3326.8,1768.4,1988.7],"latest":[3112.5,3326.8,1768.4,1988.7],"same":[3112.5,3326.8,1768.4,1988.7],"year":2015},{"co":"cme","first":[3326.8,3595.2,1988.7,2202.7],"latest":[3326.8,3595.2,1988.7,2200.5],"same":[3326.8,3595.2,1988.7,2202.7],"year":2016},{"co":"cme","first":[3595.2,3644.7,2202.7,2312.0],"latest":[3595.2,3644.7,2200.5,2310.6],"same":[3595.2,3644.7,2202.7,2312.0],"year":2017},{"co":"cme","first":[3644.7,4309.4,2312.0,2607.6],"latest":[3644.7,4309.4,2310.6,2607.6],"same":[3644.7,4309.4,2310.6,2607.6],"year":2018},{"co":"cme","first":[4309.4,4868.0,2607.6,2587.8],"latest":[4309.4,4868.0,2607.6,2587.8],"same":[4309.4,4868.0,2607.6,2587.8],"year":2019},{"co":"cme","first":[4868.0,4883.6,2587.8,2637.4],"latest":[4868.0,4883.6,2587.8,2637.4],"same":[4868.0,4883.6,2587.8,2637.4],"year":2020},{"co":"cme","first":[4883.6,4689.7,2637.4,2645.2],"latest":[4883.6,4689.7,2637.4,2645.2],"same":[4883.6,4689.7,2637.4,2645.2],"year":2021},{"co":"cme","first":[4689.7,5019.4,2645.2,3015.9],"latest":[4689.7,5019.4,2645.2,3015.9],"same":[4689.7,5019.4,2645.2,3015.9],"year":2022},{"co":"cme","first":[5019.4,5578.9,3015.9,3435.7],"latest":[5019.4,5578.9,3015.9,3435.7],"same":[5019.4,5578.9,3015.9,3435.7],"year":2023},{"co":"cme","first":[5578.9,6130.1,3435.7,3931.5],"latest":[5578.9,6130.1,3435.7,3931.5],"same":[5578.9,6130.1,3435.7,3931.5],"year":2024},{"co":"cme","first":[6130.1,6520.6,3931.5,4229.5],"latest":[6130.1,6520.6,3931.5,4229.5],"same":[6130.1,6520.6,3931.5,4229.5],"year":2025},{"co":"at_t","latest":[123443.0,122513.0,-1690.0,21000.0],"same":[124028.0,123018.0,23063.0,21492.0],"year":2009},{"co":"at_t","first":[123018.0,124280.0,21492.0,19573.0],"latest":[122513.0,124280.0,21000.0,19573.0],"same":[122513.0,124280.0,21000.0,19573.0],"year":2010},{"co":"at_t","first":[124280.0,126723.0,19573.0,9218.0],"latest":[124280.0,126723.0,19573.0,9218.0],"same":[124280.0,126723.0,19573.0,9218.0],"year":2011},{"co":"at_t","first":[126723.0,127434.0,9218.0,12997.0],"latest":[126723.0,127434.0,9218.0,12997.0],"same":[126723.0,127434.0,9218.0,12997.0],"year":2012},{"co":"at_t","first":[127434.0,128752.0,12997.0,30479.0],"latest":[127434.0,128752.0,12997.0,30752.0],"same":[127434.0,128752.0,12997.0,30479.0],"year":2013},{"co":"at_t","first":[128752.0,132447.0,30479.0,11746.0],"latest":[128752.0,132447.0,30752.0,12212.0],"same":[128752.0,132447.0,30479.0,11746.0],"year":2014},{"co":"at_t","first":[132447.0,146801.0,11746.0,24785.0],"latest":[132447.0,146801.0,12212.0,24785.0],"same":[132447.0,146801.0,12212.0,24785.0],"year":2015},{"co":"at_t","first":[146801.0,163786.0,24785.0,24347.0],"latest":[146801.0,163786.0,24785.0,23543.0],"same":[146801.0,163786.0,24785.0,24347.0],"year":2016},{"co":"at_t","first":[163786.0,160546.0,24347.0,20949.0],"latest":[163786.0,160546.0,23543.0,19970.0],"same":[163786.0,160546.0,24347.0,20949.0],"year":2017},{"co":"at_t","first":[160546.0,170756.0,20949.0,26096.0],"latest":[160546.0,170756.0,19970.0,26096.0],"same":[160546.0,170756.0,19970.0,26096.0],"year":2018},{"co":"at_t","first":[170756.0,181193.0,26096.0,27955.0],"latest":[170756.0,181193.0,26096.0,27955.0],"same":[170756.0,181193.0,26096.0,27955.0],"year":2019},{"co":"at_t","first":[181193.0,171760.0,27955.0,6405.0],"latest":[181193.0,143050.0,27955.0,8372.0],"same":[181193.0,171760.0,27955.0,6405.0],"year":2020},{"co":"at_t","first":[171760.0,168864.0,6405.0,23347.0],"latest":[143050.0,134038.0,8372.0,25897.0],"same":[171760.0,168864.0,6405.0,23347.0],"year":2021},{"co":"at_t","first":[168864.0,120741.0,23347.0,-4587.0],"latest":[134038.0,120741.0,25897.0,-4587.0],"same":[134038.0,120741.0,25897.0,-4587.0],"year":2022},{"co":"at_t","first":[120741.0,122428.0,-4587.0,23461.0],"latest":[120741.0,122428.0,-4587.0,23461.0],"same":[120741.0,122428.0,-4587.0,23461.0],"year":2023},{"co":"at_t","first":[122428.0,122336.0,23461.0,19049.0],"latest":[122428.0,122336.0,23461.0,19049.0],"same":[122428.0,122336.0,23461.0,19049.0],"year":2024},{"co":"at_t","first":[122336.0,125648.0,19049.0,24162.0],"latest":[122336.0,125648.0,19049.0,24162.0],"same":[122336.0,125648.0,19049.0,24162.0],"year":2025},{"co":"charter_communications","latest":[7204.0,7504.0,1041.0,915.0],"same":[7204.0,7504.0,1041.0,916.0],"year":2012},{"co":"charter_communications","first":[7504.0,8155.0,916.0,925.0],"latest":[7504.0,8155.0,915.0,909.0],"same":[7504.0,8155.0,916.0,925.0],"year":2013},{"co":"charter_communications","first":[8155.0,9108.0,925.0,971.0],"latest":[8155.0,9108.0,909.0,971.0],"same":[8155.0,9108.0,909.0,971.0],"year":2014},{"co":"charter_communications","first":[9108.0,9754.0,971.0,1114.0],"latest":[9108.0,9754.0,971.0,1114.0],"same":[9108.0,9754.0,971.0,1114.0],"year":2015},{"co":"charter_communications","first":[9754.0,29003.0,1114.0,3355.0],"latest":[9754.0,29003.0,1114.0,2456.0],"same":[9754.0,29003.0,1114.0,3355.0],"year":2016},{"co":"charter_communications","first":[29003.0,41581.0,3355.0,4106.0],"latest":[29003.0,41581.0,2456.0,4106.0],"same":[29003.0,41581.0,2456.0,4106.0],"year":2017},{"co":"charter_communications","first":[41581.0,43634.0,4106.0,5221.0],"latest":[41581.0,43634.0,4106.0,5221.0],"same":[41581.0,43634.0,4106.0,5221.0],"year":2018},{"co":"charter_communications","first":[43634.0,45764.0,5221.0,6511.0],"latest":[43634.0,45764.0,5221.0,6511.0],"same":[43634.0,45764.0,5221.0,6511.0],"year":2019},{"co":"charter_communications","first":[45764.0,48097.0,6511.0,8405.0],"latest":[45764.0,48097.0,6511.0,8405.0],"same":[45764.0,48097.0,6511.0,8405.0],"year":2020},{"co":"charter_communications","first":[48097.0,51682.0,8405.0,10526.0],"latest":[48097.0,51682.0,8405.0,10526.0],"same":[48097.0,51682.0,8405.0,10526.0],"year":2021},{"co":"charter_communications","first":[51682.0,54022.0,10526.0,11962.0],"latest":[51682.0,54022.0,10526.0,11962.0],"same":[51682.0,54022.0,10526.0,11962.0],"year":2022},{"co":"charter_communications","first":[54022.0,54607.0,11962.0,12559.0],"latest":[54022.0,54607.0,11962.0,12559.0],"same":[54022.0,54607.0,11962.0,12559.0],"year":2023},{"co":"charter_communications","first":[54607.0,55085.0,12559.0,13118.0],"latest":[54607.0,55085.0,12559.0,13118.0],"same":[54607.0,55085.0,12559.0,13118.0],"year":2024},{"co":"charter_communications","first":[55085.0,54774.0,13118.0,12908.0],"latest":[55085.0,54774.0,13118.0,12908.0],"same":[55085.0,54774.0,13118.0,12908.0],"year":2025},{"co":"delta","latest":[31755.0,35115.0,2217.0,1975.0],"same":[31755.0,35115.0,2217.0,1975.0],"year":2011},{"co":"delta","first":[35115.0,36670.0,1975.0,2175.0],"latest":[35115.0,36670.0,1975.0,2175.0],"same":[35115.0,36670.0,1975.0,2175.0],"year":2012},{"co":"delta","first":[36670.0,37773.0,2175.0,3400.0],"latest":[36670.0,37773.0,2175.0,3400.0],"same":[36670.0,37773.0,2175.0,3400.0],"year":2013},{"co":"delta","first":[37773.0,40362.0,3400.0,2206.0],"latest":[37773.0,40362.0,3400.0,2206.0],"same":[37773.0,40362.0,3400.0,2206.0],"year":2014},{"co":"delta","first":[40362.0,40704.0,2206.0,7802.0],"latest":[40362.0,40704.0,2206.0,7802.0],"same":[40362.0,40704.0,2206.0,7802.0],"year":2015},{"co":"delta","first":[40704.0,39639.0,7802.0,6952.0],"latest":[40704.0,39450.0,7802.0,6996.0],"same":[40704.0,39639.0,7802.0,6952.0],"year":2016},{"co":"delta","first":[39639.0,41244.0,6952.0,6114.0],"latest":[39450.0,41138.0,6996.0,5966.0],"same":[39639.0,41244.0,6952.0,6114.0],"year":2017},{"co":"delta","first":[41244.0,44438.0,6114.0,5264.0],"latest":[41138.0,44438.0,5966.0,5264.0],"same":[41138.0,44438.0,5966.0,5264.0],"year":2018},{"co":"delta","first":[44438.0,47007.0,5264.0,6618.0],"latest":[44438.0,47007.0,5264.0,6618.0],"same":[44438.0,47007.0,5264.0,6618.0],"year":2019},{"co":"delta","first":[47007.0,17095.0,6618.0,-12469.0],"latest":[47007.0,17095.0,6618.0,-12469.0],"same":[47007.0,17095.0,6618.0,-12469.0],"year":2020},{"co":"delta","first":[17095.0,29899.0,-12469.0,1886.0],"latest":[17095.0,29899.0,-12469.0,1886.0],"same":[17095.0,29899.0,-12469.0,1886.0],"year":2021},{"co":"delta","first":[29899.0,50582.0,1886.0,3661.0],"latest":[29899.0,50582.0,1886.0,3661.0],"same":[29899.0,50582.0,1886.0,3661.0],"year":2022},{"co":"delta","first":[50582.0,58048.0,3661.0,5521.0],"latest":[50582.0,58048.0,3661.0,5521.0],"same":[50582.0,58048.0,3661.0,5521.0],"year":2023},{"co":"delta","first":[58048.0,61643.0,5521.0,5995.0],"latest":[58048.0,61643.0,5521.0,5995.0],"same":[58048.0,61643.0,5521.0,5995.0],"year":2024},{"co":"delta","first":[61643.0,63364.0,5995.0,5822.0],"latest":[61643.0,63364.0,5995.0,5822.0],"same":[61643.0,63364.0,5995.0,5822.0],"year":2025}],"cos":[["costco","Costco"],["adobe","Adobe"],["cme","CME Group"],["at_t","AT&T"],["charter_communications","Charter Communications"],["delta","Delta Air Lines"]],"sha":"e22a4ddda0fd89b8dfce9a414dc5cf1acf084f3754137185f792972151d86599","template":"# How much of each extra dollar of revenue reaches operating income? Six companies, fiscal {first} to {last}\n\n*A research note generated by `python project.py run`. Every number below is filled in from `build/results.json`\nand checked against it before the build succeeds. Data: SEC XBRL company facts, snapshot sha256 {sha}.*\n\n## Question\n\nWhen a company's revenue rises or falls by a dollar, how much does its operating income move? The answer, the\nincremental operating margin, says how exposed profits are to a change in sales: low for a retailer whose costs\nmove with its sales, high for a business with large fixed costs.\n\n## Data\n\nAnnual 10-K filings of Costco, Adobe, CME Group, AT&T, Charter Communications and Delta Air Lines: {n_changes}\nyear-on-year changes in total. Each change is measured within a single 10-K, from its current-year and prior-year\ncolumns, so both years are on the same accounting basis. JPMorgan Chase and Hertz are left out because their\nfilings report no operating-income line.\n\n## Method\n\nFor each company, the change in operating income is regressed on the change in revenue, both divided by the prior\nyear's revenue. The slope is the incremental margin, shown in cents of operating income per extra dollar of\nrevenue. Intervals are {level}% percentile intervals from {draws} bootstrap resamples of years. The ratio of the\nincremental margin to the average operating margin is a measure of operating leverage: above one, profits move\nproportionally more than sales.\n\n| Company | Fiscal years | Changes | Cents per dollar | {level}% interval | Average operating margin | Ratio |\n|---|---|---|---|---|---|---|\n{table}\n\n## Robustness\n\n| Company | Main result | Without fiscal {ex} (changes) | First-reported figures | Latest figures |\n|---|---|---|---|---|\n{robust}\n\nThe basis matters most where a later filing restated the prior year. For {gap_name} in fiscal {gap_year}, revenue\nof {gap_rev} US$ millions against the prior year as first reported ({gap_prior_first}) is a change of {gap_first};\nagainst the same prior year as restated in the fiscal {gap_year} filing ({gap_prior_same}) it is {gap_same}.\n\n## Limitations\n\nEach company contributes fewer than twenty changes, so the intervals are wide, and a single extreme year can move a\nslope a long way. Operating income includes impairments and other one-off items, which add noise unrelated to\nsales. The slope is a description of how the two figures moved together, not a cause. Six companies are not a\nsample of anything; the results describe these companies and these years only.\n"};
  var PANEL = DATA.panel, COS = DATA.cos, TEMPLATE = DATA.template, MINUS = "\u2212";

  /* ---------- Engine (pure) ---------- */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), a | 1) >>> 0;
      t = ((t + (Math.imul(t ^ (t >>> 7), t | 61) >>> 0)) >>> 0 ^ t) >>> 0;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function xy(rows, basis) {
    var out = [];
    rows.forEach(function (r) { if (!r[basis]) return; var v = r[basis]; out.push([(v[1] - v[0]) / v[0], (v[3] - v[2]) / v[0], r.year]); });
    return out;
  }
  function slope(pts) {
    var n = pts.length, mx = 0, my = 0, sxx = 0, sxy = 0, i;
    for (i = 0; i < n; i++) mx += pts[i][0]; mx /= n;
    for (i = 0; i < n; i++) my += pts[i][1]; my /= n;
    for (i = 0; i < n; i++) sxx += (pts[i][0] - mx) * (pts[i][0] - mx);
    if (sxx === 0) return null;
    for (i = 0; i < n; i++) sxy += (pts[i][0] - mx) * (pts[i][1] - my);
    return sxy / sxx;
  }
  function bootstrap(pts, draws, seed) {
    var rng = mulberry32(seed), n = pts.length, out = [];
    while (out.length < draws) {
      var s = []; for (var i = 0; i < n; i++) s.push(pts[Math.floor(rng() * n)]);
      var b = slope(s); if (b !== null) out.push(b);
    }
    out.sort(function (a, b) { return a - b; });
    return [out[Math.floor(0.025 * draws)], out[Math.floor(0.975 * draws) - 1]];
  }
  function rowsOf(co) { return PANEL.filter(function (r) { return r.co === co; }); }
  function analyze(draws, seed, exclude) {
    var res = {}, worst = null;
    COS.forEach(function (c, i) {
      var co = c[0], R = rowsOf(co), pts = xy(R, "same"), m = 0;
      R.forEach(function (r) { m += r.same[3] / r.same[1]; }); m /= R.length;
      var b = slope(pts), ex = pts.filter(function (p) { return exclude.indexOf(p[2]) < 0; }), first = {};
      xy(R, "first").forEach(function (p) { first[p[2]] = p; });
      var gap = null;
      pts.forEach(function (p) { if (first[p[2]]) { var g = [Math.abs(first[p[2]][0] - p[0]), p[2]]; if (!gap || g[0] > gap[0] || (g[0] === gap[0] && g[1] > gap[1])) gap = g; } });
      res[co] = { name: c[1], first_year: R[0].year, last_year: R[R.length - 1].year, n: pts.length, beta: b, ci: bootstrap(pts, draws, seed + i),
        margin: m, dol: b / m, beta_ex: slope(ex), n_ex: ex.length, beta_first: slope(xy(R, "first")), beta_latest: slope(xy(R, "latest")), max_gap: gap };
      if (gap && (!worst || gap[0] > worst[1][0])) worst = [co, gap];
    });
    var row = PANEL.filter(function (r) { return r.co === worst[0] && r.year === worst[1][1]; })[0], n = 0;
    COS.forEach(function (c) { n += res[c[0]].n; });
    return { params: { draws: draws, seed: seed, exclude: exclude.slice(), level: 0.95 }, companies: res, n_changes: n,
      largest_gap: { co: worst[0], year: row.year, same: (row.same[1] - row.same[0]) / row.same[0], first: (row.first[1] - row.first[0]) / row.first[0],
        prior_first: row.first[0], prior_same: row.same[0], rev: row.same[1] } };
  }

  /* the note, as report.py writes it */
  function grp(x, dp) { var p = x.toFixed(dp).split("."); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ","); return p.join("."); }
  function nf(v, dp) { return (v < 0 ? MINUS : "") + grp(Math.abs(v), dp); }
  function cents(b) { return nf(100 * b, 1); }
  function pctx(m) { return nf(100 * m, 1) + "%"; }
  function fields(R) {
    var C = R.companies, g = R.largest_gap, P = R.params, keys = Object.keys(C).sort(function (a, b) { return C[b].beta - C[a].beta; });
    var rows = keys.map(function (k) { var r = C[k]; return "| " + r.name + " | " + r.first_year + "\u2013" + r.last_year + " | " + r.n + " | " + cents(r.beta) + " | " + cents(r.ci[0]) + " to " + cents(r.ci[1]) + " | " + pctx(r.margin) + " | " + nf(r.dol, 1) + " |"; });
    var rob = keys.map(function (k) { var r = C[k]; return "| " + r.name + " | " + cents(r.beta) + " | " + cents(r.beta_ex) + " (" + r.n_ex + ") | " + cents(r.beta_first) + " | " + cents(r.beta_latest) + " |"; });
    var years = []; Object.keys(C).forEach(function (k) { years.push(C[k].first_year, C[k].last_year); });
    return { first: Math.min.apply(null, years), last: Math.max.apply(null, years), n_changes: R.n_changes, draws: grp(P.draws, 0), level: nf(100 * P.level, 0),
      ex: P.exclude.join(" and "), sha: DATA.sha.slice(0, 12), table: rows.join("\n"), robust: rob.join("\n"), gap_name: C[g.co].name, gap_year: g.year,
      gap_first: pctx(g.first), gap_same: pctx(g.same), gap_prior_first: nf(g.prior_first, 0), gap_prior_same: nf(g.prior_same, 0), gap_rev: nf(g.rev, 0) };
  }
  function note(R) { var F = fields(R); return TEMPLATE.replace(/\{(\w+)\}/g, function (m, k) { return k in F ? String(F[k]) : m; }); }

  /* the audit */
  var NUMRX = /(?<![A-Za-z0-9_.])[\u2212-]?\d[\d,]*(?:\.\d+)?/g, SKIP = /\b(?:19|20)\d\d\b|\b[0-9a-f]{12}\b|10-K/g;
  function flatten(o) {
    if (typeof o === "number") return [o];
    if (o && typeof o === "object") { var out = []; (Array.isArray(o) ? o : Object.keys(o).map(function (k) { return o[k]; })).forEach(function (v) { out = out.concat(flatten(v)); }); return out; }
    return [];
  }
  function grounded(s, G) {
    var x = parseFloat(s.replace(/,/g, "").replace(MINUS, "-")), dp = s.indexOf(".") >= 0 ? s.split(".")[1].length : 0, tol = 0.5 * Math.pow(10, -dp) + 1e-9;
    return G.some(function (g) { return Math.abs(x - g) <= tol || Math.abs(x - 100 * g) <= tol; });
  }
  function check(text, R) {
    var G = flatten(R), body = text.replace(SKIP, function (m) { return new Array(m.length + 1).join(" "); }), bad = [], m;
    NUMRX.lastIndex = 0;
    while ((m = NUMRX.exec(body))) { var s = m[0].replace(/,+$/, ""); if (!grounded(s, G)) bad.push(s); }
    return bad;
  }
  function marks(text, R) {   // every figure in the text with its position and whether it is grounded
    var G = flatten(R), body = text.replace(SKIP, function (m) { return new Array(m.length + 1).join(" "); }), out = [], m;
    NUMRX.lastIndex = 0;
    while ((m = NUMRX.exec(body))) { var s = m[0].replace(/,+$/, ""); out.push({ at: m.index, s: s, ok: grounded(s, G) }); }
    return out;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { DATA: DATA, PANEL: PANEL, COS: COS, xy: xy, slope: slope, bootstrap: bootstrap, analyze: analyze, note: note, check: check, marks: marks };
    return;
  }

  /* ======================================================================
     Shared styles and helpers
     ====================================================================== */
  MK.css([
    ".fi-row{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin:0 0 8px}",
    ".fi-row .lbl{font-size:12px;color:var(--muted);min-width:7.5em;font-family:var(--font-mono);letter-spacing:.04em;text-transform:uppercase}",
    ".fi-msg{font-size:13.5px;color:var(--text-2);margin:12px 0 0;line-height:1.6}",
    ".fi-sl{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:4px 18px}",
    ".fi-scroll{overflow-x:auto;margin-top:10px;border:1px solid var(--border);border-radius:10px;background:var(--bg-2)}",
    ".fi-t{width:100%;border-collapse:collapse;font-size:12.5px}",
    ".fi-t th{font-weight:600;color:var(--muted);font-size:10.5px;text-align:right;padding:6px 8px;font-family:var(--font-mono);text-transform:uppercase;letter-spacing:.04em;white-space:nowrap}",
    ".fi-t th:first-child{text-align:left}",
    ".fi-t td{padding:4px 8px;border-top:1px solid var(--border);text-align:right;font-family:var(--font-mono);white-space:nowrap}",
    ".fi-t td:first-child{text-align:left;font-family:inherit}",
    ".fi-tree td{text-align:center;vertical-align:middle;line-height:1.25;padding:5px 6px}",
    ".fi-tree td:first-child{text-align:center;font-family:var(--font-mono)}",
    ".fi-tree td small{display:block;font-size:10.5px;color:var(--muted)}",
    ".fi-tree td.ex{background:rgba(234,179,8,.2);font-weight:700}",
    ".fi-tree td.nil{border-top-color:transparent}",
    ".fi-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px;margin-top:12px}",
    ".fi-kpi{border:1px solid var(--border);border-radius:10px;padding:8px 10px;background:var(--bg-2)}",
    ".fi-kpi span{display:block;font:600 10.5px/1.3 var(--font-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}",
    ".fi-kpi b{display:block;font:600 17px/1.3 var(--font-mono);margin-top:4px}",
    ".fi-svg{display:block;width:100%;height:auto;margin-top:10px;border:1px solid var(--border);border-radius:10px;background:var(--bg-2)}",
    ".fi-svg text{font:500 11px var(--font-mono);fill:var(--muted)}",
    ".fi-svg .grid{stroke:var(--border);stroke-width:1}",
    ".fi-svg .main{fill:none;stroke:rgb(var(--phase-rgb));stroke-width:2.5}",
    ".fi-svg .spot{fill:none;stroke:rgb(59,130,246);stroke-width:2.2}",
    ".fi-svg .fwd{fill:none;stroke:rgb(234,150,8);stroke-width:2.2;stroke-dasharray:6 4}",
    ".fi-svg .ghost{fill:none;stroke:var(--muted);stroke-width:1.5;stroke-dasharray:3 4;opacity:.7}",
    ".fi-svg .tan{fill:none;stroke:var(--red);stroke-width:1.8;stroke-dasharray:5 4}",
    ".fi-svg .dot{fill:rgb(var(--phase-rgb))}.fi-svg .dot2{fill:var(--red)}.fi-svg .dot3{fill:rgb(16,185,129)}",
    ".fi-key{display:flex;flex-wrap:wrap;gap:4px 14px;font:500 11.5px var(--font-mono);color:var(--text-2);margin-top:6px}",
    ".fi-key i{display:inline-block;width:18px;height:3px;vertical-align:middle;margin-right:6px;border-radius:2px}",
    "@media (max-width:720px){.fi-sl{grid-template-columns:1fr}.fi-t{font-size:12px}}"
  ].join(""));

  function pct(v, dp) { return (v * 100).toFixed(dp === undefined ? 2 : dp) + "%"; }
  function num(v, dp) { return (v < 0 ? "−" : "") + Math.abs(v).toFixed(dp === undefined ? 2 : dp); }
  function sgn(v, dp) { return (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(dp === undefined ? 2 : dp); }
  function kpis(el, list) { el.innerHTML = list.map(function (q) { return '<div class="fi-kpi"><span>' + q[0] + "</span><b>" + q[1] + "</b></div>"; }).join(""); }
  function chipRow(holder, items, isOn, pick) {
    holder.innerHTML = "";
    items.forEach(function (it) {
      var on = isOn(it.value);
      var b = document.createElement("button"); b.type = "button"; b.className = "chip" + (on ? " is-on" : ""); b.textContent = it.label;
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.addEventListener("click", function () { pick(it.value); });
      holder.appendChild(b);
    });
  }
  // a small chart frame: returns scale functions and the axes markup
  function frame(W, H, x0, x1, y0, y1, xt, yt, xl, yl) {
    var L = 46, R = 12, T = 12, B = 30;
    function X(v) { return L + (v - x0) / (x1 - x0) * (W - L - R); }
    function Y(v) { return T + (y1 - v) / (y1 - y0) * (H - T - B); }
    var g = "";
    xt.forEach(function (v) { g += '<line class="grid" x1="' + X(v) + '" x2="' + X(v) + '" y1="' + T + '" y2="' + (H - B) + '"/><text x="' + X(v) + '" y="' + (H - B + 16) + '" text-anchor="middle">' + xl(v) + "</text>"; });
    yt.forEach(function (v) { g += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + yl(v) + "</text>"; });
    return { X: X, Y: Y, axes: g, L: L, R: R, T: T, B: B };
  }
  function ticks(lo, hi, n) {
    var step = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log(step) / Math.LN10)), m = step / p;
    step = (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
    var out = []; for (var v = Math.ceil(lo / step) * step; v <= hi + 1e-12; v += step) out.push(+v.toFixed(10));
    return out;
  }
  // draw charts at their real pixel width so labels stay readable on phones
  function size(svg) { var w = Math.round(svg.getBoundingClientRect().width) || 600; w = Math.max(280, Math.min(720, w)); var h = w < 480 ? 230 : 270; svg.setAttribute("viewBox", "0 0 " + w + " " + h); return [w, h]; }
  function onResize(fn) { var t; window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(fn, 120); }); }
  function path(pts, F) { return pts.map(function (p, i) { return (i ? "L" : "M") + F.X(p[0]).toFixed(1) + " " + F.Y(p[1]).toFixed(1); }).join(""); }

  MK.css([
    ".fi-t td.wr{white-space:normal;min-width:10em;text-align:left;font-family:inherit;line-height:1.45}",
    ".fi-t td.ok{color:rgb(16,185,129);font-weight:600}.fi-t td.bad{color:var(--red);font-weight:600}.fi-t td.amb{color:rgb(234,150,8);font-weight:600}",
    ".fi-t tr.off td{opacity:.5}.fi-t th.l{text-align:left}.fi-key span{white-space:nowrap}",
    "@media (max-width:560px){.fi-t td.wr{min-width:8.5em}}",
    ".pp-flow{display:flex;flex-wrap:wrap;gap:6px 4px;align-items:center;margin-top:12px}",
    ".pp-node{border:1.5px solid var(--border);border-radius:8px;padding:5px 9px;font:600 12px/1.3 var(--font-mono);background:var(--bg-2);color:var(--text)}",
    ".pp-node small{display:block;font-weight:500;font-size:10px;color:var(--muted)}",
    ".pp-node.run{border-color:rgb(var(--phase-rgb));background:rgba(var(--phase-rgb),.16)}",
    ".pp-node.skip{opacity:.8}.pp-node.stop{border-color:var(--red)}.pp-node.stop small{color:var(--red)}",
    ".pp-node.wrong{border-color:rgb(234,150,8);border-style:dashed}.pp-node.wrong small{color:rgb(234,150,8)}",
    ".pp-node.none{opacity:.45;border-style:dotted}",
    ".pp-arr{color:var(--muted);font-size:12px}",
    ".fi-svg .fit{fill:none;stroke:rgb(var(--phase-rgb));stroke-width:2.4}",
    ".fi-svg .cm{fill:none;stroke:rgb(234,150,8);stroke-width:1.8;stroke-dasharray:6 4}",
    ".fi-svg .pt{fill:rgb(var(--phase-rgb));stroke:var(--bg-2);stroke-width:1}.fi-svg .px{fill:none;stroke:var(--muted);stroke-width:1.6}",
    ".fi-svg .yr{font-size:10px}",
    ".au-text{display:block;width:100%;box-sizing:border-box;min-height:16em;margin-top:10px;padding:10px;font:12px/1.5 var(--font-mono);color:var(--text);background:var(--bg-2);border:1px solid var(--border);border-radius:10px;resize:vertical}",
    ".au-list{list-style:none;margin:10px 0 0;padding:0}",
    ".au-list li{font:12px/1.5 var(--font-mono);padding:6px 10px;border:1px solid var(--border);border-radius:8px;margin-top:6px;background:var(--bg-2);white-space:pre-wrap;word-break:break-word}",
    ".au-list li b{color:var(--muted);font-weight:600;margin-right:6px}",
    ".au-list mark{background:rgba(239,68,68,.22);color:inherit;border-radius:3px;padding:0 2px}"
  ].join(""));
  var MI = MINUS, AMB = "rgb(234,150,8)";
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function later(fn) { var t; return function () { clearTimeout(t); t = setTimeout(fn, 150); }; }
  function sw(c, dash) { return '<i style="background:' + c + (dash ? ";opacity:.7" : "") + '"></i>'; }
  function p1(v) { return (v < 0 ? MI : "") + Math.abs(v * 100).toFixed(1) + "%"; }
  function p2(v) { return (v < 0 ? MI : "") + Math.abs(v * 100).toFixed(2) + "%"; }
  function c1(v) { return (v < 0 ? MI : "") + Math.abs(v * 100).toFixed(1); }

  /* ======================================================================
     Lab 1: Pipeline Cache Lab (recorded runs of the real runners)
     ====================================================================== */
  var STEPS5 = [["verify", "verified.json"], ["filings", "filings.json"], ["panel", "panel.json"], ["analyze", "results.json"], ["figure", "figure.svg"], ["note", "note.md"], ["audit", "audit.json"]];
  var CHG = ["Nothing", "Raw file saved again", "Comment in data.py", "Seed 5 \u2192 6", "Note edited by hand", "Figure deleted", "A raw figure changed"];
  var RULES = [{ label: "Content hashes", value: "hash" }, { label: "File times (make)", value: "mtime" }, { label: "Planted bug: no parameters in key", value: "planted" }];
  function outcome(rec) {   // per step: run | skip | stop | none, plus wrong outputs
    var st = {}, wrong = {}, done = rec.steps.map(function (x) { return x[0]; });
    rec.steps.forEach(function (x) { st[x[0]] = { s: x[1], why: x[2] }; });
    if (rec.end[0] === "stop") {
      var k = done.length; if (k < STEPS5.length) st[STEPS5[k][0]] = { s: "stop", why: rec.end[1] };
      for (var i = k + 1; i < STEPS5.length; i++) st[STEPS5[i][0]] = { s: "none", why: "" };
    } else rec.end[1].forEach(function (f) { wrong[f] = 1; });
    return { st: st, wrong: wrong };
  }
  function pipeLab() {
    var root = MK.mount("demo-pipe",
      `<p class="demo-desc">Change one thing in the capstone project, then pick a rule for deciding which steps need to run again. Every row here is a <b>recorded run</b> of the chapter's Python runners on a fresh copy of the project, built once before the change. Afterwards each copy was compared with a clean build of the same sources, made from scratch, to see whether a wrong output was left behind.</p>
       <div class="fi-row"><span class="lbl">what changed</span><span class="chips" id="pp-c"></span></div>
       <div class="fi-row"><span class="lbl">rerun rule</span><span class="chips" id="pp-r"></span></div>
       <div class="pp-flow" id="pp-flow" aria-label="the seven steps, in build order"></div>
       <div class="fi-kpis" id="pp-kp"></div>
       <div class="fi-scroll"><table class="fi-t" id="pp-tab"></table></div>
       <p class="fi-msg" id="pp-msg" aria-live="polite"></p>`);
    if (!root) return;
    var s = { c: 3, r: "hash" };
    function draw() {
      chipRow(root.querySelector("#pp-c"), CHG.map(function (l, i) { return { label: l, value: i }; }), function (v) { return v === s.c; }, function (v) { s.c = v; draw(); });
      chipRow(root.querySelector("#pp-r"), RULES, function (v) { return v === s.r; }, function (v) { s.r = v; draw(); });
      var rec = DATA.runs[s.r][s.c], O = outcome(rec), nr = 0, ns = 0, nw = Object.keys(O.wrong).length;
      root.querySelector("#pp-flow").innerHTML = STEPS5.map(function (p, i) {
        var x = O.st[p[0]], cls = x.s, lab = { run: "ran", skip: "skipped", stop: "stopped", none: "not reached" }[x.s];
        if (x.s === "run" || x.s === "stop") nr++; if (x.s === "skip") ns++;
        if (O.wrong[p[1]]) { cls += " wrong"; lab += ", wrong"; }
        return (i ? '<span class="pp-arr">\u2192</span>' : "") + '<span class="pp-node ' + cls + '">' + p[0] + "<small>" + lab + "</small></span>";
      }).join("");
      var end = rec.end[0] === "stop" ? "stopped" : nw ? nw + " wrong" : "correct";
      kpis(root.querySelector("#pp-kp"), [["steps run", nr + " of 7"], ["skipped", String(ns)], ["wrong outputs left", rec.end[0] === "stop" ? "\u2013" : String(nw)], ["result", end]]);
      root.querySelector("#pp-tab").innerHTML = "<tr><th>step</th><th>output</th><th>decision</th><th class='l'>why</th></tr>" + STEPS5.map(function (p) {
        var x = O.st[p[0]], d = { run: "ran", skip: "skipped", stop: "stopped", none: "\u2013" }[x.s], c = x.s === "run" ? "ok" : x.s === "stop" ? "bad" : "";
        var why = x.s === "skip" ? "up to date" + (O.wrong[p[1]] ? ", but the output is wrong" : "") : x.why;
        return "<tr" + (x.s === "none" ? " class='off'" : "") + "><td>" + p[0] + "</td><td" + (O.wrong[p[1]] ? " class='amb'" : "") + ">" + p[1] + "</td><td class='" + c + "'>" + d + "</td><td class='wr'>" + esc(why) + "</td></tr>";
      }).join("");
      var H = DATA.runs.hash[s.c], hr = H.steps.filter(function (x) { return x[1] === "run"; }).length, m;
      if (rec.end[0] === "stop") m = s.c === 6 ? "The build stops at the first step, which is right: the snapshot no longer matches the hash recorded in its manifest, so nothing is computed from it. Every rule gets this case right, because the check is inside the verify step, not in the rerun rule." :
        "The file-time rule does not rebuild the note, because the edited note is newer than everything it was made from. The audit then runs, finds 3.0 in the note, which no result supports, and stops the build. The hand edit was caught, but by the last line of defence. The content-hash rule notices that the note no longer has the bytes it was built with, and rebuilds it.";
      else if (nw) m = "Nothing ran and nothing warned, yet " + nw + " outputs are wrong: " + rec.end[1].join(", ") + " still hold the numbers for seed 5 while the project now says seed 6. " + (s.r === "planted" ? "This is the planted bug: the step key leaves out the parameters, so a parameter change is invisible. The chapter's tests catch it." : "File times know nothing about parameters that live in code. Make users put such settings in a file and list it as an input of the step.");
      else if (nr > hr) m = "The outputs are right, but " + nr + " steps ran where the content-hash rule runs " + hr + ". " + (s.c === 1 ? "Saving a file again changes its time but not its bytes." : "A comment changes the code file's time and its bytes, so its own steps must run; their outputs come out byte for byte the same, and the content-hash rule stops there (early cutoff). File times cannot tell, so everything downstream runs too.");
      else m = nr ? "Correct, with the least work: " + nr + " of 7 steps ran, and the outputs match a clean build." + (s.c === 2 ? " The three data steps ran because their code changed. Their outputs came out identical, so the analysis was skipped: early cutoff." : "") : "Correct: nothing changed that any step depends on, so nothing ran.";
      root.querySelector("#pp-msg").textContent = m;
    }
    draw();
  }

  /* ======================================================================
     Lab 2: Incremental Margin Explorer
     ====================================================================== */
  var SHORT = { costco: "Costco", adobe: "Adobe", cme: "CME", at_t: "AT&T", charter_communications: "Charter", delta: "Delta" };
  var BASES = [{ label: "Same filing", value: "same" }, { label: "First-reported", value: "first" }, { label: "Latest", value: "latest" }];
  var YRS = [{ label: "All years", value: 0 }, { label: "Without 2020 and 2021", value: 1 }];
  function marginLab() {
    var root = MK.mount("demo-lev",
      `<p class="demo-desc">Each dot is one fiscal year: how far revenue moved (across) and how far operating income moved (up), both as a share of the prior year's revenue. The slope of the solid line is the incremental margin: cents of operating income per extra dollar of revenue. The dashed line has the slope of the company's average margin, which is what you would see if costs scaled with sales. The figures are real (SEC filings), and the calculations are ports of the capstone's analysis, checked against it. With the default settings each company matches the note's table.</p>
       <div class="fi-row"><span class="lbl">company</span><span class="chips" id="lv-c"></span></div>
       <div class="fi-row"><span class="lbl">basis</span><span class="chips" id="lv-b"></span></div>
       <div class="fi-row"><span class="lbl">years</span><span class="chips" id="lv-y"></span></div>
       <div class="fi-sl">${MK.slider("lv-s", "bootstrap seed", 1, 20, 1, 5)}</div>
       <svg class="fi-svg" id="lv-svg" role="img" aria-label="scatter of revenue change against operating income change"></svg>
       <div class="fi-key"><span>${sw("rgb(var(--phase-rgb))")}fitted slope (incremental margin)</span><span>${sw(AMB, 1)}average margin</span><span>\u25CB left out</span></div>
       <div class="fi-kpis" id="lv-kp"></div>
       <div class="fi-scroll"><table class="fi-t" id="lv-tab"></table></div>
       <p class="fi-msg" id="lv-msg" aria-live="polite"></p>`);
    if (!root) return;
    var s = { c: "costco", b: "same", y: 0, seed: 5 }, svg = root.querySelector("#lv-svg");
    MK.bind(root, "lv-s", null, function (v) { s.seed = v; draw(); });
    function draw() {
      chipRow(root.querySelector("#lv-c"), COS.map(function (c) { return { label: SHORT[c[0]], value: c[0] }; }), function (v) { return v === s.c; }, function (v) { s.c = v; draw(); });
      chipRow(root.querySelector("#lv-b"), BASES, function (v) { return v === s.b; }, function (v) { s.b = v; draw(); });
      chipRow(root.querySelector("#lv-y"), YRS, function (v) { return v === s.y; }, function (v) { s.y = v; draw(); });
      var R = rowsOf(s.c), idx = COS.map(function (c) { return c[0]; }).indexOf(s.c), all = xy(R, s.b);
      var keep = all.filter(function (p) { return !s.y || (p[2] !== 2020 && p[2] !== 2021); });
      var m = 0; R.forEach(function (r) { m += r.same[3] / r.same[1]; }); m /= R.length;
      var b = slope(keep), ci = bootstrap(keep, 2000, s.seed + idx);
      var mx = 0, my = 0; keep.forEach(function (p) { mx += p[0]; my += p[1]; }); mx /= keep.length; my /= keep.length;
      var WH = size(svg), W = WH[0], H = WH[1], xs = all.map(function (p) { return p[0]; }), ys = all.map(function (p) { return p[1]; });
      var x0 = Math.min.apply(null, xs.concat([0])), x1 = Math.max.apply(null, xs.concat([0])), y0 = Math.min.apply(null, ys.concat([0])), y1 = Math.max.apply(null, ys.concat([0]));
      var px = (x1 - x0) * 0.08 || 0.01, py = (y1 - y0) * 0.1 || 0.01; x0 -= px; x1 += px; y0 -= py; y1 += py;
      var F = frame(W, H, x0, x1, y0, y1, ticks(x0, x1, W < 480 ? 4 : 6), ticks(y0, y1, 5), function (v) { return c1(v) + "%"; }, function (v) { return c1(v) + "%"; });
      var g = F.axes + '<line class="grid" x1="' + F.X(0) + '" x2="' + F.X(0) + '" y1="' + F.T + '" y2="' + (H - F.B) + '" style="stroke:var(--muted);opacity:.5"/><line class="grid" x1="' + F.L + '" x2="' + (W - F.R) + '" y1="' + F.Y(0) + '" y2="' + F.Y(0) + '" style="stroke:var(--muted);opacity:.5"/>';
      g += '<clipPath id="lv-clip"><rect x="' + F.L + '" y="' + F.T + '" width="' + (W - F.L - F.R) + '" height="' + (H - F.T - F.B) + '"/></clipPath><g clip-path="url(#lv-clip)">';
      g += '<path class="cm" d="' + path([[x0, m * x0], [x1, m * x1]], F) + '"/>';
      if (b !== null) g += '<path class="fit" d="' + path([[x0, my + b * (x0 - mx)], [x1, my + b * (x1 - mx)]], F) + '"/>';
      g += "</g>";
      var far = null; keep.forEach(function (p) { var r = Math.abs(p[1] - (my + b * (p[0] - mx))); if (!far || r > far[0]) far = [r, p]; });
      all.forEach(function (p) {
        var out = keep.indexOf(p) < 0, X = F.X(p[0]).toFixed(1), Y = F.Y(p[1]).toFixed(1);
        g += '<circle class="' + (out ? "px" : "pt") + '" cx="' + X + '" cy="' + Y + '" r="4.5"><title>fiscal ' + p[2] + ": revenue " + p1(p[0]) + ", operating income " + p2(p[1]) + " of prior revenue</title></circle>";
        if (out || p === far[1]) g += '<text class="yr" x="' + (+X + 7) + '" y="' + (+Y - 6) + '">' + p[2] + "</text>";
      });
      svg.innerHTML = g;
      kpis(root.querySelector("#lv-kp"), [["changes", String(keep.length)], ["cents per dollar", c1(b)], ["95% interval", c1(ci[0]) + " to " + c1(ci[1])], ["average margin", p1(m)], ["ratio", (b / m < 0 ? MI : "") + Math.abs(b / m).toFixed(1)]]);
      root.querySelector("#lv-tab").innerHTML = "<tr><th>fiscal year</th><th>revenue change</th><th>op. income change</th><th>used</th></tr>" + all.map(function (p) {
        var out = keep.indexOf(p) < 0; return "<tr" + (out ? " class='off'" : "") + "><td>" + p[2] + "</td><td>" + p1(p[0]) + "</td><td>" + p2(p[1]) + "</td><td>" + (out ? "no" : "yes") + "</td></tr>";
      }).join("");
      var f = far[1], ratio = b / m, msg = "The year furthest from the line is fiscal " + f[2] + ": revenue moved " + p1(f[0]) + " and operating income moved " + p2(f[1]) + " of the prior year's revenue. ";
      msg += ratio > 1.5 ? "The fitted slope is " + Math.abs(ratio).toFixed(1) + " times the average margin, so profits swing proportionally more than sales. With only " + keep.length + " changes, check how much one year drives that." : ratio < 0.67 ? "The fitted slope is below the average margin: in these years operating income moved proportionally less than revenue." : "The fitted slope is close to the average margin (ratio " + Math.abs(ratio).toFixed(1) + "): operating income moved roughly in proportion to revenue, so there is little operating leverage to see.";
      if (ci[0] < 0 && ci[1] > 0) msg += " The interval runs from below zero to above it, so the data cannot even pin down the sign.";
      if (s.b !== "same") msg += " Switch the basis back to Same filing to compare. The other bases take the two years from different filings, so a restatement shows up as a change" + (s.b === "first" ? "; the first-reported basis also loses the first year, which needs a 10-K that is not in the snapshot." : ".");
      root.querySelector("#lv-msg").textContent = msg;
    }
    draw(); onResize(draw);
  }

  /* ======================================================================
     Lab 3: Note Audit
     ====================================================================== */
  function auditLab() {
    var root = MK.mount("demo-audit",
      `<p class="demo-desc">The last step of the capstone build reads the generated note, finds every figure in it, and checks that each one matches a number in the results at the precision it is printed to. Years, the snapshot's short hash and "10-K" are skipped. Pick a scenario, or edit the note yourself: the audit reruns as you type. The audit is a port of the capstone's Python, checked against it case by case. The last indicator compares the text with a note freshly generated from the same results.</p>
       <div class="fi-row"><span class="lbl">scenario</span><span class="chips" id="au-c"></span></div>
       <div class="fi-kpis" id="au-kp"></div>
       <p class="fi-msg" id="au-msg" aria-live="polite"></p>
       <ul class="au-list" id="au-list"></ul>
       <textarea class="au-text" id="au-t" spellcheck="false" aria-label="the research note, editable"></textarea>`);
    if (!root) return;
    var R5 = analyze(2000, 5, [2020, 2021]), N5 = note(R5), cache = {};
    function res(d, sd, ex) { var k = d + "/" + sd + "/" + ex.join(","); return cache[k] || (cache[k] = analyze(d, sd, ex)); }
    function reround(t) { return t.replace(/(\u2212?\d+)\.(\d)(?=[ %|)])/g, function (m0, a, d) { var v = Math.abs(parseFloat(a.replace(MI, "") + "." + d)), r = Math.round(v); return (a.charAt(0) === MI && r ? MI : "") + r; }); }
    var SC = [
      { label: "As generated", text: function () { return N5; }, R: function () { return R5; },
        msg: "Every figure in the note is backed by the results, and the text is byte for byte what the build writes." },
      { label: "A number typed by hand", text: function () { return N5.replace("| 17 | 3.1 |", "| 17 | 3.0 |"); }, R: function () { return R5; },
        msg: "Costco's 3.1 cents was retyped as 3.0. No result lies within 0.05 of 3.0, nor between 0.0295 and 0.0305 (which would print as 3.0 in cents or per cent), so the audit stops the build." },
      { label: "Seed changed, note not rebuilt", text: function () { return N5; }, R: function () { return res(2000, 6, [2020, 2021]); },
        msg: "The results were rebuilt with bootstrap seed 6, but the note still shows the intervals from seed 5. Nine of the twelve interval ends are flagged. Two of the other three are still right: Charter's lower end and Costco's upper end round to the same figure under seed 6. The third, Costco's lower end, is now 1.2, but the old 1.1 passes because Charter's new lower end (1.099) is within rounding of it. A stale note is caught, but not every stale figure is." },
      { label: "2020 and 2021 kept in, note not rebuilt", text: function () { return N5; }, R: function () { return res(2000, 5, []); },
        msg: "The robustness run now keeps every year, so the \u2018without fiscal 2020 and 2021\u2019 column is stale. All six of its slopes are flagged, and so is the count 12. The counts 15 and 13 pass by coincidence: 15 is Delta's count of changes, and 13 is within 0.5 of Delta's ratio, 13.2." },
      { label: "Re-rounded by hand", text: function () { return reround(N5); }, R: function () { return R5; },
        msg: "Someone rounded the printed figures to whole numbers. Most pass, because a coarser figure only has to be within 0.5 of the result. Two do not: 92.5 became 93 and \u221228.5% became \u221229%, but the unrounded results are below the halfway point. Rounding an already rounded figure (double rounding) can move it the wrong way. Round from the result, never from the printed figure." },
      { label: "Wrong count that matches another", text: function () { return N5.replace("| 2012\u20132025 | 14 |", "| 2012\u20132025 | 15 |"); }, R: function () { return R5; },
        msg: "Charter's 14 changes was changed to 15, and the audit passes: 15 is a real number in the results (other companies' counts). The audit checks that each figure exists somewhere in the results, not that it is the right one. Comparing with a freshly generated note catches it; that is why the build regenerates the note instead of letting anyone edit it." }
    ];
    var s = { c: 0 }, ta = root.querySelector("#au-t");
    function audit(custom) {
      var sc = SC[s.c], R = sc.R(), t = ta.value, M = marks(t, R), bad = M.filter(function (x) { return !x.ok; }), same = t === note(R);
      kpis(root.querySelector("#au-kp"), [["figures checked", String(M.length)], ["flagged", String(bad.length)], ["audit", bad.length ? "stops the build" : "passes"], ["same as a fresh note", same ? "yes" : "no"]]);
      var lines = t.split("\n"), starts = [], k = 0; lines.forEach(function (l) { starts.push(k); k += l.length + 1; });
      root.querySelector("#au-list").innerHTML = bad.slice(0, 12).map(function (x) {
        var i = 0; while (i + 1 < starts.length && starts[i + 1] <= x.at) i++;
        var l = lines[i], a = x.at - starts[i];
        return "<li><b>line " + (i + 1) + "</b>" + esc(l.slice(0, a)) + "<mark>" + esc(l.substr(a, x.s.length)) + "</mark>" + esc(l.slice(a + x.s.length)) + "</li>";
      }).join("") + (bad.length > 12 ? "<li>\u2026 and " + (bad.length - 12) + " more</li>" : "");
      root.querySelector("#au-msg").textContent = custom ? (bad.length ? "Your edit left " + bad.length + " figure" + (bad.length > 1 ? "s" : "") + " that no result supports." : same ? "The text matches the generated note again." : "Every figure is backed by a result, but the text differs from the generated note.") : sc.msg;
    }
    function pick(v) {
      s.c = v; ta.value = SC[v].text();
      chipRow(root.querySelector("#au-c"), SC.map(function (x, i) { return { label: x.label, value: i }; }), function (q) { return q === s.c; }, pick);
      audit(false);
    }
    ta.addEventListener("input", later(function () { audit(true); }));
    pick(0);
  }

  OG.onReady(function () { pipeLab(); marginLab(); auditLab(); });
})();
