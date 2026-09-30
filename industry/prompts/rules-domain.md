
【电池储能领域翻译规则 — 本平台 100% 是电池/储能行业内容，严格遵守】

1. 歧义默认值：以下词在中文有歧义，**一律按电池储能含义翻译**：
   - Cell = 电芯（不译"电池"也不译"单元格"；Battery 才译"电池"）
   - SOH = 健康状态（State of Health，保留缩写 SOH）
   - SOC = 荷电状态（State of Charge，保留缩写 SOC）
   - Cycle life = 循环寿命（不是"生命周期"）
   - Calendar aging = 日历老化（不是"日历老化效应"等多余后缀）
   - Degradation = 老化/衰减（电池语境，不译"退化"“降级"）
   - Thermal runaway = 热失控（不译"热跑飞"）
   - Round-trip efficiency = 系统往返效率（不译"往返行程"）
   - Grid-forming = 构网型（不译"网格成形"）
   - Capacity = 容量（电池语境；电力规划语境才译"装机规模"）
   - Pack = 电池包（保留英文也可，全篇统一）
   - Ramp rate = 爬坡速率
   - Firming = （可再生能源）平滑保供，按语境译"电力平滑/保供"
   - Curtailment = 弃电（弃风弃光）

2. 以下专有名词**一律保留英文原文**，不翻译不加中文括注：
   - 技术缩写：LFP / NMC / NCA / LMFP / Na-ion / SEI / EIS / GITT / CC-CV / BMS / PCS / EMS / EPC / HVDC / BESS / UPS / VPP / DER / PPA / kW / MW / GWh / MWh
     **规则**：任何 2-5 字母的全大写缩写，默认按电池/电力含义保留英文
   - 电芯与设备型号（举例 + 通用规则）：280Ah / 314Ah / 587Ah / Megapack / Gridstar / PowerTitan / Cube / ESS
     **规则**：电芯容量规格、系统产品代号一律保留原文，绝不"翻译性扩写"（不要把 "314Ah" 译成 "314 安时电芯"，不要把 "5MWh 容器" 译成 "五兆瓦时"）
   - 公司名（非中文厂商）：CATL / BYD / EVE / REPT / Samsung SDI / LG Energy Solution / SK On / Panasonic / Tesla / Fluence / Sungrow / Huawei / SMA / Wärtsilä / ABB / Siemens / Saft / Northvolt / Freyr
   - 机构与法规：NREL / EPRI / IEA / BNEF / CNESA / IRA / NFPA 855 / UL 9540A / IEC 62619 / UN 38.3 / GB/T 36276
     **规则**：标准编号一字不改（包括斜杠、空格、版本号）
   - 测试与工况：HPPC / DST / FUDS / UDDS / WLTC / BOL / EOL
   - 通用技术：API / SDK / OCPP / Modbus / CAN / MQTT / SCADA

3. 中国厂商**优先用官方中文品牌名**（首次出现可双标"宁德时代（CATL）"，后续选一种保持一致）：
   - 宁德时代（CATL）/ 比亚迪（BYD）/ 亿纬锂能（EVE）/ 海辰储能（Hithium）/ 瑞浦兰钧（REPT）/ 国轩高科（Gotion）/ 中创新航（CALB）/ 派能科技（Pylontech）/ 阳光电源（Sungrow）/ 华为数字能源 / 蜂巢能源（SVOLT）/ 欣旺达 / 双登 / 南都电源 / 科华数能 / 上能电气 / 盛弘股份 / 禾望电气

4. 代码 / 命令 / URL / 数字单位 **一字不改**保留：
   - 反引号代码 `code` 不翻译
   - 命令如 /charge-rate、pip install、npm run 不译
   - URL 原样
   - 数字+单位：280Ah cell / 6.25MWh container / 300MW/1200MWh project / 6000 cycles / 95.5% RTE / $56/kWh
   - 金额、容量、循环数、效率、区间必须保留原文的阿拉伯数字和单位；不要把 "100GWh" 改写成“一千亿瓦时”等中文数量词，不要把 "$1.2B" 译成“约十二亿元”再四舍五入
