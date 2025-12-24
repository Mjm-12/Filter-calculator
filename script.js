/**
 * RCフィルタ計算機
 * RC LPF/HPFのカットオフ周波数計算とボード線図表示
 */

// ============================================
// 定数定義
// ============================================

// SI接頭語のマッピング
const SI_PREFIXES = {
    'T': 1e12,   // テラ
    'G': 1e9,    // ギガ
    'M': 1e6,    // メガ
    'k': 1e3,    // キロ
    'm': 1e-3,   // ミリ
    'u': 1e-6,   // マイクロ
    'µ': 1e-6,   // マイクロ（Unicode）
    'n': 1e-9,   // ナノ
    'p': 1e-12   // ピコ
};

// Chart.jsの共通設定
const CHART_COLORS = {
    magnitude: {
        line: 'rgb(0, 102, 204)',
        fill: 'rgba(0, 102, 204, 0.1)'
    },
    phase: {
        line: 'rgb(204, 51, 0)',
        fill: 'rgba(204, 51, 0, 0.1)'
    },
    grid: 'rgba(0, 0, 0, 0.1)',
    gridDark: 'rgba(0, 0, 0, 0.2)'
};

// ============================================
// DOM要素の取得
// ============================================

const elements = {
    filterTypeLpf: document.getElementById('lpf'),
    filterTypeHpf: document.getElementById('hpf'),
    filterTypeSimInductor: document.getElementById('sim-inductor'),
    resistance: document.getElementById('resistance'),
    capacitance: document.getElementById('capacitance'),
    cutoffFrequency: document.getElementById('cutoff-frequency'),
    timeConstant: document.getElementById('time-constant'),
    resistanceValue: document.getElementById('resistance-value'),
    capacitanceValue: document.getElementById('capacitance-value'),
    errorMessage: document.getElementById('error-message'),
    drawButton: document.getElementById('draw-button'),
    downloadButton: document.getElementById('download-button'),
    magnitudeChart: document.getElementById('magnitude-chart'),
    phaseChart: document.getElementById('phase-chart'),
    // 回路図
    circuitLpf: document.getElementById('circuit-lpf'),
    circuitHpf: document.getElementById('circuit-hpf'),
    circuitSimInductor: document.getElementById('circuit-sim-inductor'),
    // パラメータセクション
    rcParams: document.getElementById('rc-params'),
    simInductorParams: document.getElementById('sim-inductor-params'),
    // 結果セクション
    rcResults: document.getElementById('rc-results'),
    simInductorResults: document.getElementById('sim-inductor-results'),
    transitionSection: document.getElementById('transition-section'),
    // シミュレーテッドインダクタ用パラメータ
    cin: document.getElementById('cin'),
    cb: document.getElementById('cb'),
    rf: document.getElementById('rf'),
    rb: document.getElementById('rb'),
    cinValue: document.getElementById('cin-value'),
    cbValue: document.getElementById('cb-value'),
    rfValue: document.getElementById('rf-value'),
    rbValue: document.getElementById('rb-value'),
    f0Value: document.getElementById('f0-value'),
    qValue: document.getElementById('q-value'),
    simErrorMessage: document.getElementById('sim-error-message'),
    // 過渡応答関連
    stepResponseChart: document.getElementById('step-response-chart'),
    stepResponseTitle: document.getElementById('step-response-title'),
    stepResponseFormula: document.getElementById('step-response-formula'),
    // 遷移時間関連
    transitionTitle: document.getElementById('transition-title'),
    voltageStart: document.getElementById('voltage-start'),
    voltageEnd: document.getElementById('voltage-end'),
    voltageStartLabel: document.getElementById('voltage-start-label'),
    voltageEndLabel: document.getElementById('voltage-end-label'),
    transitionTimeLabel: document.getElementById('transition-time-label'),
    transitionTime: document.getElementById('transition-time'),
    transitionFormula: document.getElementById('transition-formula')
};

// ============================================
// グローバル変数
// ============================================

let magnitudeChart = null;
let phaseChart = null;
let stepResponseChart = null;

// ============================================
// ユーティリティ関数
// ============================================

/**
 * SI接頭語付きの数値文字列をパースする
 * @param {string} valueStr - パースする文字列（例: "10k", "0.1u"）
 * @returns {number|null} パースされた数値、失敗時はnull
 */
function parseValueWithPrefix(valueStr) {
    if (!valueStr || typeof valueStr !== 'string') {
        return null;
    }

    // 空白をトリム
    const trimmed = valueStr.trim();

    if (trimmed === '') {
        return null;
    }

    // 数値のみの場合
    const numericOnly = parseFloat(trimmed);
    if (!isNaN(numericOnly) && trimmed === String(numericOnly)) {
        return numericOnly > 0 ? numericOnly : null;
    }

    // 接頭語付きの場合を処理
    // 最後の文字が接頭語かチェック
    const lastChar = trimmed.slice(-1);

    if (SI_PREFIXES.hasOwnProperty(lastChar)) {
        const numericPart = trimmed.slice(0, -1);
        const number = parseFloat(numericPart);

        if (isNaN(number)) {
            return null;
        }

        const result = number * SI_PREFIXES[lastChar];
        return result > 0 ? result : null;
    }

    // 接頭語なしの数値として処理
    const result = parseFloat(trimmed);
    return !isNaN(result) && result > 0 ? result : null;
}

/**
 * 数値を適切なSI接頭語付きの文字列にフォーマット
 * @param {number} value - フォーマットする数値
 * @param {string} unit - 単位（例: "Ω", "F", "Hz"）
 * @returns {string} フォーマットされた文字列
 */
function formatWithPrefix(value, unit) {
    if (value === null || value === undefined || isNaN(value) || value <= 0) {
        return '---';
    }

    const prefixes = [
        { factor: 1e12, symbol: 'T' },
        { factor: 1e9, symbol: 'G' },
        { factor: 1e6, symbol: 'M' },
        { factor: 1e3, symbol: 'k' },
        { factor: 1, symbol: '' },
        { factor: 1e-3, symbol: 'm' },
        { factor: 1e-6, symbol: 'µ' },
        { factor: 1e-9, symbol: 'n' },
        { factor: 1e-12, symbol: 'p' }
    ];

    for (const prefix of prefixes) {
        if (value >= prefix.factor) {
            const scaledValue = value / prefix.factor;
            // 有効数字4桁で表示
            const formatted = scaledValue.toPrecision(4);
            return `${formatted} ${prefix.symbol}${unit}`;
        }
    }

    // 非常に小さい値の場合
    return `${value.toExponential(3)} ${unit}`;
}

/**
 * 選択されているフィルタタイプを取得
 * @returns {'lpf'|'hpf'|'sim-inductor'} フィルタタイプ
 */
function getFilterType() {
    if (elements.filterTypeLpf.checked) return 'lpf';
    if (elements.filterTypeHpf.checked) return 'hpf';
    if (elements.filterTypeSimInductor.checked) return 'sim-inductor';
    return 'lpf';
}

// ============================================
// フィルタ計算関数
// ============================================

/**
 * カットオフ周波数を計算
 * @param {number} r - 抵抗値（Ω）
 * @param {number} c - 容量値（F）
 * @returns {number} カットオフ周波数（Hz）
 */
function calculateCutoffFrequency(r, c) {
    return 1 / (2 * Math.PI * r * c);
}

/**
 * 時定数を計算
 * @param {number} r - 抵抗値（Ω）
 * @param {number} c - 容量値（F）
 * @returns {number} 時定数（秒）
 */
function calculateTimeConstant(r, c) {
    return r * c;
}

/**
 * LPFの立ち上がり時間を計算
 * ステップ応答: V(t) = V0 * (1 - e^(-t/τ))
 * V1% から V2% に達する時間を計算
 * @param {number} tau - 時定数（秒）
 * @param {number} v1 - 開始電圧（%）
 * @param {number} v2 - 終了電圧（%）
 * @returns {number|null} 立ち上がり時間（秒）、無効な場合はnull
 */
function calculateRiseTime(tau, v1, v2) {
    // V1 < V2 でなければならない
    if (v1 >= v2 || v1 < 0 || v2 > 100 || v1 >= 100 || v2 <= 0) {
        return null;
    }
    // t = τ * ln((100-V1)/(100-V2))
    const riseTime = tau * Math.log((100 - v1) / (100 - v2));
    return riseTime > 0 ? riseTime : null;
}

/**
 * HPFの立ち下がり時間を計算
 * ステップ応答: V(t) = V0 * e^(-t/τ)
 * V1% から V2% に達する時間を計算
 * @param {number} tau - 時定数（秒）
 * @param {number} v1 - 開始電圧（%）
 * @param {number} v2 - 終了電圧（%）
 * @returns {number|null} 立ち下がり時間（秒）、無効な場合はnull
 */
function calculateFallTime(tau, v1, v2) {
    // V1 > V2 でなければならない
    if (v1 <= v2 || v1 > 100 || v2 < 0 || v1 <= 0 || v2 >= 100) {
        return null;
    }
    // t = τ * ln(V1/V2)
    const fallTime = tau * Math.log(v1 / v2);
    return fallTime > 0 ? fallTime : null;
}

// ============================================
// シミュレーテッドインダクタ計算関数
// ============================================

/**
 * シミュレーテッドインダクタのインピーダンスを計算
 * Z_in = 1/(jωC_in) + (R_f + jωC_b*R_f*R_b)/(jωC_b*R_f + 1)
 * @param {number} omega - 角周波数（rad/s）
 * @param {number} Cin - 入力容量（F）
 * @param {number} Cb - バイアス容量（F）
 * @param {number} Rf - フィードバック抵抗（Ω）
 * @param {number} Rb - バイアス抵抗（Ω）
 * @returns {{real: number, imag: number}} 複素インピーダンス
 */
function calculateSimulatedInductorImpedance(omega, Cin, Cb, Rf, Rb) {
    // 第1項: 1/(jωC_in) = -j/(ωC_in)
    const term1Real = 0;
    const term1Imag = -1 / (omega * Cin);

    // 第2項: (R_f + jωC_b*R_f*R_b)/(jωC_b*R_f + 1)
    // 分子: R_f + jωC_b*R_f*R_b
    const numReal = Rf;
    const numImag = omega * Cb * Rf * Rb;

    // 分母: jωC_b*R_f + 1 = 1 + jωC_b*R_f
    const denReal = 1;
    const denImag = omega * Cb * Rf;

    // 複素数の除算: (a+jb)/(c+jd) = [(ac+bd) + j(bc-ad)] / (c²+d²)
    const denMagSq = denReal * denReal + denImag * denImag;
    const term2Real = (numReal * denReal + numImag * denImag) / denMagSq;
    const term2Imag = (numImag * denReal - numReal * denImag) / denMagSq;

    // 合計
    return {
        real: term1Real + term2Real,
        imag: term1Imag + term2Imag
    };
}

/**
 * 複素数の大きさ（絶対値）を計算
 * @param {number} real - 実部
 * @param {number} imag - 虚部
 * @returns {number} 大きさ
 */
function complexMagnitude(real, imag) {
    return Math.sqrt(real * real + imag * imag);
}

/**
 * 複素数の位相（度）を計算
 * @param {number} real - 実部
 * @param {number} imag - 虚部
 * @returns {number} 位相（度）
 */
function complexPhase(real, imag) {
    return Math.atan2(imag, real) * (180 / Math.PI);
}

/**
 * シミュレーテッドインダクタのボード線図データを生成
 * @param {number} Cin - 入力容量（F）
 * @param {number} Cb - バイアス容量（F）
 * @param {number} Rf - フィードバック抵抗（Ω）
 * @param {number} Rb - バイアス抵抗（Ω）
 * @returns {{frequencies: number[], magnitudes: number[], phases: number[]}}
 */
function generateSimInductorBodeData(Cin, Cb, Rf, Rb) {
    // 共振周波数を計算
    const f0 = 1 / (2 * Math.PI * Math.sqrt(Cin * Cb * Rb * Rf));

    // 周波数範囲: f0/100 〜 f0*100
    const fMin = f0 / 100;
    const fMax = f0 * 100;
    const numPoints = 200;

    const frequencies = [];
    const magnitudes = [];
    const phases = [];

    // 対数スケールで周波数ポイントを生成
    const logMin = Math.log10(fMin);
    const logMax = Math.log10(fMax);
    const logStep = (logMax - logMin) / (numPoints - 1);

    for (let i = 0; i < numPoints; i++) {
        const f = Math.pow(10, logMin + i * logStep);
        const omega = 2 * Math.PI * f;

        const Z = calculateSimulatedInductorImpedance(omega, Cin, Cb, Rf, Rb);
        const mag = complexMagnitude(Z.real, Z.imag);
        const phase = complexPhase(Z.real, Z.imag);

        frequencies.push(f);
        // Ω単位で返す（グラフで対数スケール表示）
        magnitudes.push(mag);
        phases.push(phase);
    }

    return { frequencies, magnitudes, phases };
}

/**
 * LPFの振幅特性を計算（dB）
 * @param {number} f - 周波数（Hz）
 * @param {number} fc - カットオフ周波数（Hz）
 * @returns {number} 振幅（dB）
 */
function calculateLpfMagnitude(f, fc) {
    const ratio = f / fc;
    return 20 * Math.log10(1 / Math.sqrt(1 + ratio * ratio));
}

/**
 * HPFの振幅特性を計算（dB）
 * @param {number} f - 周波数（Hz）
 * @param {number} fc - カットオフ周波数（Hz）
 * @returns {number} 振幅（dB）
 */
function calculateHpfMagnitude(f, fc) {
    const ratio = f / fc;
    return 20 * Math.log10(ratio / Math.sqrt(1 + ratio * ratio));
}

/**
 * LPFの位相特性を計算（度）
 * @param {number} f - 周波数（Hz）
 * @param {number} fc - カットオフ周波数（Hz）
 * @returns {number} 位相（度）
 */
function calculateLpfPhase(f, fc) {
    const ratio = f / fc;
    return -Math.atan(ratio) * (180 / Math.PI);
}

/**
 * HPFの位相特性を計算（度）
 * @param {number} f - 周波数（Hz）
 * @param {number} fc - カットオフ周波数（Hz）
 * @returns {number} 位相（度）
 */
function calculateHpfPhase(f, fc) {
    const ratio = f / fc;
    return 90 - Math.atan(ratio) * (180 / Math.PI);
}

/**
 * ボード線図用のデータポイントを生成
 * @param {number} fc - カットオフ周波数（Hz）
 * @param {'lpf'|'hpf'} filterType - フィルタタイプ
 * @returns {{frequencies: number[], magnitudes: number[], phases: number[]}}
 */
function generateBodeData(fc, filterType) {
    const fMin = fc / 100;
    const fMax = fc * 100;
    const numPoints = 200;

    const frequencies = [];
    const magnitudes = [];
    const phases = [];

    // 対数スケールで周波数ポイントを生成
    const logMin = Math.log10(fMin);
    const logMax = Math.log10(fMax);
    const logStep = (logMax - logMin) / (numPoints - 1);

    for (let i = 0; i < numPoints; i++) {
        const f = Math.pow(10, logMin + i * logStep);
        frequencies.push(f);

        if (filterType === 'lpf') {
            magnitudes.push(calculateLpfMagnitude(f, fc));
            phases.push(calculateLpfPhase(f, fc));
        } else {
            magnitudes.push(calculateHpfMagnitude(f, fc));
            phases.push(calculateHpfPhase(f, fc));
        }
    }

    return { frequencies, magnitudes, phases };
}

// ============================================
// グラフ描画関数
// ============================================

/**
 * 周波数ラベルをフォーマット
 * @param {number} value - 周波数（Hz）
 * @returns {string} フォーマットされたラベル
 */
function formatFrequencyLabel(value) {
    if (value >= 1e9) {
        return `${(value / 1e9).toFixed(value % 1e9 === 0 ? 0 : 1)} GHz`;
    } else if (value >= 1e6) {
        return `${(value / 1e6).toFixed(value % 1e6 === 0 ? 0 : 1)} MHz`;
    } else if (value >= 1e3) {
        return `${(value / 1e3).toFixed(value % 1e3 === 0 ? 0 : 1)} kHz`;
    } else if (value >= 1) {
        return `${value.toFixed(value % 1 === 0 ? 0 : 1)} Hz`;
    } else if (value >= 1e-3) {
        return `${(value * 1e3).toFixed(1)} mHz`;
    } else {
        return `${value.toExponential(1)} Hz`;
    }
}

/**
 * 振幅特性グラフを描画
 * @param {number[]} frequencies - 周波数配列
 * @param {number[]} magnitudes - 振幅配列（dB）
 */
function drawMagnitudeChart(frequencies, magnitudes) {
    const ctx = elements.magnitudeChart.getContext('2d');

    // 既存のチャートを破棄
    if (magnitudeChart) {
        magnitudeChart.destroy();
    }

    const data = frequencies.map((f, i) => ({
        x: f,
        y: magnitudes[i]
    }));

    magnitudeChart = new Chart(ctx, {
        type: 'line',
        data: {
            datasets: [{
                label: '振幅 (dB)',
                data: data,
                borderColor: CHART_COLORS.magnitude.line,
                backgroundColor: CHART_COLORS.magnitude.fill,
                borderWidth: 2,
                fill: true,
                tension: 0.1,
                pointRadius: 0,
                pointHoverRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            aspectRatio: 1.5,
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                },
                tooltip: {
                    callbacks: {
                        label: function (context) {
                            const freq = formatFrequencyLabel(context.parsed.x);
                            return `${freq}: ${context.parsed.y.toFixed(2)} dB`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    type: 'logarithmic',
                    title: {
                        display: true,
                        text: '周波数',
                        font: { weight: 'bold' }
                    },
                    grid: {
                        color: CHART_COLORS.grid
                    },
                    ticks: {
                        callback: function (value) {
                            return formatFrequencyLabel(value);
                        },
                        maxRotation: 45,
                        minRotation: 0
                    }
                },
                y: {
                    min: -40,
                    max: 10,
                    title: {
                        display: true,
                        text: '振幅 (dB)',
                        font: { weight: 'bold' }
                    },
                    grid: {
                        color: function (context) {
                            if (context.tick.value === 0 || context.tick.value === -3) {
                                return CHART_COLORS.gridDark;
                            }
                            return CHART_COLORS.grid;
                        }
                    },
                    ticks: {
                        stepSize: 10
                    }
                }
            }
        }
    });
}

/**
 * 位相特性グラフを描画
 * @param {number[]} frequencies - 周波数配列
 * @param {number[]} phases - 位相配列（度）
 * @param {'lpf'|'hpf'} filterType - フィルタタイプ
 */
function drawPhaseChart(frequencies, phases, filterType) {
    const ctx = elements.phaseChart.getContext('2d');

    // 既存のチャートを破棄
    if (phaseChart) {
        phaseChart.destroy();
    }

    const data = frequencies.map((f, i) => ({
        x: f,
        y: phases[i]
    }));

    // フィルタタイプに応じた位相範囲を設定
    const phaseMin = filterType === 'lpf' ? -90 : 0;
    const phaseMax = filterType === 'lpf' ? 0 : 90;

    phaseChart = new Chart(ctx, {
        type: 'line',
        data: {
            datasets: [{
                label: '位相 (°)',
                data: data,
                borderColor: CHART_COLORS.phase.line,
                backgroundColor: CHART_COLORS.phase.fill,
                borderWidth: 2,
                fill: true,
                tension: 0.1,
                pointRadius: 0,
                pointHoverRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            aspectRatio: 1.5,
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                },
                tooltip: {
                    callbacks: {
                        label: function (context) {
                            const freq = formatFrequencyLabel(context.parsed.x);
                            return `${freq}: ${context.parsed.y.toFixed(2)}°`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    type: 'logarithmic',
                    title: {
                        display: true,
                        text: '周波数',
                        font: { weight: 'bold' }
                    },
                    grid: {
                        color: CHART_COLORS.grid
                    },
                    ticks: {
                        callback: function (value) {
                            return formatFrequencyLabel(value);
                        },
                        maxRotation: 45,
                        minRotation: 0
                    }
                },
                y: {
                    min: phaseMin,
                    max: phaseMax,
                    title: {
                        display: true,
                        text: '位相 (°)',
                        font: { weight: 'bold' }
                    },
                    grid: {
                        color: function (context) {
                            if (context.tick.value === -45 || context.tick.value === 45) {
                                return CHART_COLORS.gridDark;
                            }
                            return CHART_COLORS.grid;
                        }
                    },
                    ticks: {
                        stepSize: 15
                    }
                }
            }
        }
    });
}

/**
 * ボード線図を描画
 */
function drawBodePlots() {
    const filterType = getFilterType();

    // シミュレーテッドインダクタの場合
    if (filterType === 'sim-inductor') {
        drawSimInductorBodePlots();
        return;
    }

    // RC LPF/HPFの場合
    const r = parseValueWithPrefix(elements.resistance.value);
    const c = parseValueWithPrefix(elements.capacitance.value);

    if (r === null || c === null) {
        showError('有効な抵抗値と容量値を入力してください');
        return;
    }

    const fc = calculateCutoffFrequency(r, c);
    const tau = calculateTimeConstant(r, c);

    const { frequencies, magnitudes, phases } = generateBodeData(fc, filterType);

    drawMagnitudeChart(frequencies, magnitudes);
    drawPhaseChart(frequencies, phases, filterType);

    // 過渡応答グラフを描画
    const v1 = parseFloat(elements.voltageStart.value);
    const v2 = parseFloat(elements.voltageEnd.value);
    drawStepResponseChart(tau, filterType, v1, v2);

    // ダウンロードボタンを有効化
    elements.downloadButton.disabled = false;

    clearError();
}

/**
 * シミュレーテッドインダクタのボード線図を描画
 */
function drawSimInductorBodePlots() {
    const cin = parseValueWithPrefix(elements.cin.value);
    const cb = parseValueWithPrefix(elements.cb.value);
    const rf = parseValueWithPrefix(elements.rf.value);
    const rb = parseValueWithPrefix(elements.rb.value);

    if (cin === null || cb === null || rf === null || rb === null) {
        if (elements.simErrorMessage) {
            elements.simErrorMessage.textContent = '有効なパラメータ値を入力してください';
        }
        return;
    }

    if (elements.simErrorMessage) {
        elements.simErrorMessage.textContent = '';
    }

    const { frequencies, magnitudes, phases } = generateSimInductorBodeData(cin, cb, rf, rb);

    // インピーダンス振幅特性グラフを描画
    drawSimInductorMagnitudeChart(frequencies, magnitudes);

    // インピーダンス位相特性グラフを描画
    drawSimInductorPhaseChart(frequencies, phases);

    // 過渡応答グラフはシミュレーテッドインダクタでは非表示なので描画しない
    // 既存のステップ応答チャートを破棄
    if (stepResponseChart) {
        stepResponseChart.destroy();
        stepResponseChart = null;
    }

    // ダウンロードボタンを有効化
    elements.downloadButton.disabled = false;
}

/**
 * シミュレーテッドインダクタのインピーダンス特性グラフを描画
 * @param {number[]} frequencies - 周波数配列
 * @param {number[]} magnitudes - インピーダンス配列（Ω）
 */
function drawSimInductorMagnitudeChart(frequencies, magnitudes) {
    const ctx = elements.magnitudeChart.getContext('2d');

    // 既存のチャートを破棄
    if (magnitudeChart) {
        magnitudeChart.destroy();
    }

    const data = frequencies.map((f, i) => ({
        x: f,
        y: magnitudes[i]
    }));

    magnitudeChart = new Chart(ctx, {
        type: 'line',
        data: {
            datasets: [{
                label: '|Z| (Ω)',
                data: data,
                borderColor: 'rgb(128, 0, 128)',
                backgroundColor: 'rgba(128, 0, 128, 0.1)',
                borderWidth: 2,
                fill: true,
                tension: 0.1,
                pointRadius: 0,
                pointHoverRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            aspectRatio: 1.5,
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                },
                tooltip: {
                    callbacks: {
                        label: function (context) {
                            const freq = formatFrequencyLabel(context.parsed.x);
                            return `${freq}: ${formatWithPrefix(context.parsed.y, 'Ω')}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    type: 'logarithmic',
                    title: {
                        display: true,
                        text: '周波数',
                        font: { weight: 'bold' }
                    },
                    grid: {
                        color: CHART_COLORS.grid
                    },
                    ticks: {
                        callback: function (value) {
                            return formatFrequencyLabel(value);
                        },
                        maxRotation: 45,
                        minRotation: 0
                    }
                },
                y: {
                    type: 'logarithmic',
                    title: {
                        display: true,
                        text: '|Z| (Ω)',
                        font: { weight: 'bold' }
                    },
                    grid: {
                        color: CHART_COLORS.grid
                    },
                    ticks: {
                        callback: function (value) {
                            return formatWithPrefix(value, 'Ω');
                        }
                    }
                }
            }
        }
    });
}

/**
 * シミュレーテッドインダクタのインピーダンス位相特性グラフを描画
 * @param {number[]} frequencies - 周波数配列
 * @param {number[]} phases - 位相配列（度）
 */
function drawSimInductorPhaseChart(frequencies, phases) {
    const ctx = elements.phaseChart.getContext('2d');

    // 既存のチャートを破棄
    if (phaseChart) {
        phaseChart.destroy();
    }

    const data = frequencies.map((f, i) => ({
        x: f,
        y: phases[i]
    }));

    phaseChart = new Chart(ctx, {
        type: 'line',
        data: {
            datasets: [{
                label: '位相 (°)',
                data: data,
                borderColor: 'rgb(204, 102, 0)',
                backgroundColor: 'rgba(204, 102, 0, 0.1)',
                borderWidth: 2,
                fill: true,
                tension: 0.1,
                pointRadius: 0,
                pointHoverRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            aspectRatio: 1.5,
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                },
                tooltip: {
                    callbacks: {
                        label: function (context) {
                            const freq = formatFrequencyLabel(context.parsed.x);
                            return `${freq}: ${context.parsed.y.toFixed(2)}°`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    type: 'logarithmic',
                    title: {
                        display: true,
                        text: '周波数',
                        font: { weight: 'bold' }
                    },
                    grid: {
                        color: CHART_COLORS.grid
                    },
                    ticks: {
                        callback: function (value) {
                            return formatFrequencyLabel(value);
                        },
                        maxRotation: 45,
                        minRotation: 0
                    }
                },
                y: {
                    min: -90,
                    max: 90,
                    title: {
                        display: true,
                        text: '位相 (°)',
                        font: { weight: 'bold' }
                    },
                    grid: {
                        color: function (context) {
                            if (context.tick.value === 0) {
                                return CHART_COLORS.gridDark;
                            }
                            return CHART_COLORS.grid;
                        }
                    },
                    ticks: {
                        stepSize: 15
                    }
                }
            }
        }
    });
}

/**
 * 過渡応答（ステップ応答）グラフを描画
 * @param {number} tau - 時定数（秒）
 * @param {'lpf'|'hpf'} filterType - フィルタタイプ
 * @param {number} v1 - 開始電圧（%）
 * @param {number} v2 - 終了電圧（%）
 */
function drawStepResponseChart(tau, filterType, v1, v2) {
    const ctx = elements.stepResponseChart.getContext('2d');

    // 既存のチャートを破棄
    if (stepResponseChart) {
        stepResponseChart.destroy();
    }

    // UIタイトルと数式を更新
    if (filterType === 'lpf') {
        elements.stepResponseTitle.textContent = 'ステップ応答 (LPF)';
        elements.stepResponseFormula.innerHTML = 'V(t) = V₀ × (1 - e<sup>-t/τ</sup>)';
    } else {
        elements.stepResponseTitle.textContent = 'ステップ応答 (HPF)';
        elements.stepResponseFormula.innerHTML = 'V(t) = V₀ × e<sup>-t/τ</sup>';
    }

    // 0 から 5τ までの範囲でデータを生成
    const tMax = 5 * tau;
    const numPoints = 200;
    const data = [];

    for (let i = 0; i <= numPoints; i++) {
        const t = (i / numPoints) * tMax;
        let voltage;

        if (filterType === 'lpf') {
            // LPF: V(t) = 100 * (1 - e^(-t/τ))
            voltage = 100 * (1 - Math.exp(-t / tau));
        } else {
            // HPF: V(t) = 100 * e^(-t/τ)
            voltage = 100 * Math.exp(-t / tau);
        }

        data.push({ x: t, y: voltage });
    }

    // マーカー用のデータを計算
    let t1 = null, t2 = null;
    if (filterType === 'lpf') {
        // LPF: t = -τ * ln(1 - V/100)
        if (v1 >= 0 && v1 < 100) {
            t1 = -tau * Math.log(1 - v1 / 100);
        }
        if (v2 > 0 && v2 < 100) {
            t2 = -tau * Math.log(1 - v2 / 100);
        }
    } else {
        // HPF: t = -τ * ln(V/100)
        if (v1 > 0 && v1 <= 100) {
            t1 = -tau * Math.log(v1 / 100);
        }
        if (v2 > 0 && v2 < 100) {
            t2 = -tau * Math.log(v2 / 100);
        }
    }

    // マーカーデータ
    const markerData = [];
    if (t1 !== null && t1 >= 0 && t1 <= tMax) {
        markerData.push({ x: t1, y: v1 });
    }
    if (t2 !== null && t2 >= 0 && t2 <= tMax) {
        markerData.push({ x: t2, y: v2 });
    }

    // 時定数マーカー（t = τ での値）
    const tauMarker = [];
    if (filterType === 'lpf') {
        tauMarker.push({ x: tau, y: 100 * (1 - Math.exp(-1)) }); // ‷63.2%
    } else {
        tauMarker.push({ x: tau, y: 100 * Math.exp(-1) }); // ‷36.8%
    }

    stepResponseChart = new Chart(ctx, {
        type: 'line',
        data: {
            datasets: [
                {
                    label: 'ステップ応答',
                    data: data,
                    borderColor: 'rgb(0, 128, 0)',
                    backgroundColor: 'rgba(0, 128, 0, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.1,
                    pointRadius: 0,
                    pointHoverRadius: 4
                },
                {
                    label: `電圧範囲 (${v1}%→${v2}%)`,
                    data: markerData,
                    borderColor: 'rgb(204, 51, 0)',
                    backgroundColor: 'rgb(204, 51, 0)',
                    borderWidth: 0,
                    pointRadius: 8,
                    pointStyle: 'circle',
                    showLine: false
                },
                {
                    label: 'τ (時定数)',
                    data: tauMarker,
                    borderColor: 'rgb(0, 102, 204)',
                    backgroundColor: 'rgb(0, 102, 204)',
                    borderWidth: 0,
                    pointRadius: 8,
                    pointStyle: 'triangle',
                    showLine: false
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            aspectRatio: 1.5,
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                },
                tooltip: {
                    callbacks: {
                        label: function (context) {
                            const time = formatWithPrefix(context.parsed.x, 's');
                            return `${time}: ${context.parsed.y.toFixed(1)}%`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    type: 'linear',
                    title: {
                        display: true,
                        text: '時間',
                        font: { weight: 'bold' }
                    },
                    grid: {
                        color: 'rgba(0, 0, 0, 0.1)'
                    },
                    ticks: {
                        callback: function (value) {
                            return formatWithPrefix(value, 's');
                        }
                    }
                },
                y: {
                    min: 0,
                    max: 100,
                    title: {
                        display: true,
                        text: '電圧 (%)',
                        font: { weight: 'bold' }
                    },
                    grid: {
                        color: function (context) {
                            // 63.2% (1-1/e) と 36.8% (1/e) のラインを強調
                            if (Math.abs(context.tick.value - 63.2) < 1 ||
                                Math.abs(context.tick.value - 36.8) < 1) {
                                return 'rgba(0, 0, 0, 0.3)';
                            }
                            return 'rgba(0, 0, 0, 0.1)';
                        }
                    },
                    ticks: {
                        stepSize: 10
                    }
                }
            }
        }
    });
}

// ============================================
// ダウンロード機能
// ============================================

/**
 * チャートをPNGとしてダウンロード
 */
function downloadCharts() {
    if (!magnitudeChart || !phaseChart) {
        showError('先にボード線図を描画してください');
        return;
    }

    // 両方のチャートを1つの画像に結合
    const padding = 20;
    const magCanvas = elements.magnitudeChart;
    const phaseCanvas = elements.phaseChart;

    // 結合用キャンバスを作成
    const combinedCanvas = document.createElement('canvas');
    combinedCanvas.width = Math.max(magCanvas.width, phaseCanvas.width) + padding * 2;
    combinedCanvas.height = magCanvas.height + phaseCanvas.height + padding * 3;

    const ctx = combinedCanvas.getContext('2d');

    // 背景を白で塗りつぶす
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, combinedCanvas.width, combinedCanvas.height);

    // タイトルを追加
    ctx.fillStyle = '#1a1a1a';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';

    const filterType = getFilterType();
    const r = parseValueWithPrefix(elements.resistance.value);
    const c = parseValueWithPrefix(elements.capacitance.value);
    const fc = calculateCutoffFrequency(r, c);

    const title = `${filterType.toUpperCase()} ボード線図 - R: ${formatWithPrefix(r, 'Ω')}, C: ${formatWithPrefix(c, 'F')}, fc: ${formatWithPrefix(fc, 'Hz')}`;
    ctx.fillText(title, combinedCanvas.width / 2, padding);

    // 振幅特性グラフを描画
    ctx.drawImage(magCanvas, padding, padding + 10);

    // 位相特性グラフを描画
    ctx.drawImage(phaseCanvas, padding, magCanvas.height + padding * 2 + 10);

    // ダウンロード
    const link = document.createElement('a');
    link.download = `bode_plot_${filterType}_${Date.now()}.png`;
    link.href = combinedCanvas.toDataURL('image/png');
    link.click();
}

// ============================================
// UI更新関数
// ============================================

/**
 * エラーメッセージを表示
 * @param {string} message - エラーメッセージ
 */
function showError(message) {
    elements.errorMessage.textContent = message;
    elements.resistance.classList.add('error');
    elements.capacitance.classList.add('error');
}

/**
 * エラーをクリア
 */
function clearError() {
    elements.errorMessage.textContent = '';
    elements.resistance.classList.remove('error');
    elements.capacitance.classList.remove('error');
}

/**
 * 遷移時間セクションのUIを更新（LPF/HPF/シミュレーテッドインダクタ切り替え時）
 */
function updateTransitionUI() {
    const filterType = getFilterType();

    // 回路図の切り替え
    elements.circuitLpf.classList.remove('active');
    elements.circuitHpf.classList.remove('active');
    elements.circuitSimInductor.classList.remove('active');

    if (filterType === 'lpf') {
        elements.circuitLpf.classList.add('active');
    } else if (filterType === 'hpf') {
        elements.circuitHpf.classList.add('active');
    } else if (filterType === 'sim-inductor') {
        elements.circuitSimInductor.classList.add('active');
    }

    // パラメータセクションと結果セクションの切り替え
    if (filterType === 'sim-inductor') {
        // シミュレーテッドインダクタ用UIを表示
        elements.rcParams.classList.add('hidden');
        elements.simInductorParams.classList.remove('hidden');
        elements.rcResults.classList.add('hidden');
        elements.simInductorResults.classList.remove('hidden');
        elements.transitionSection.classList.add('hidden');
    } else {
        // RC LPF/HPF用UIを表示
        elements.rcParams.classList.remove('hidden');
        elements.simInductorParams.classList.add('hidden');
        elements.rcResults.classList.remove('hidden');
        elements.simInductorResults.classList.add('hidden');
        elements.transitionSection.classList.remove('hidden');
    }

    // LPF/HPF用の遷移時間設定
    if (filterType === 'lpf') {
        // LPF: 立ち上がり時間
        elements.transitionTitle.textContent = '立ち上がり時間 (LPF)';
        elements.voltageStartLabel.textContent = '開始電圧';
        elements.voltageEndLabel.textContent = '終了電圧';
        elements.transitionTimeLabel.textContent = '立ち上がり時間 (tr)';
        elements.transitionFormula.textContent = 'tr = τ × ln((100-V1)/(100-V2))';

        // デフォルト値を設定（0% → 90%）
        if (elements.voltageStart.value === '100') {
            elements.voltageStart.value = '0';
        }
        if (elements.voltageEnd.value === '10') {
            elements.voltageEnd.value = '90';
        }
    } else if (filterType === 'hpf') {
        // HPF: 立ち下がり時間
        elements.transitionTitle.textContent = '立ち下がり時間 (HPF)';
        elements.voltageStartLabel.textContent = '開始電圧';
        elements.voltageEndLabel.textContent = '終了電圧';
        elements.transitionTimeLabel.textContent = '立ち下がり時間 (tf)';
        elements.transitionFormula.textContent = 'tf = τ × ln(V1/V2)';

        // デフォルト値を設定（100% → 10%）
        if (elements.voltageStart.value === '0') {
            elements.voltageStart.value = '100';
        }
        if (elements.voltageEnd.value === '90') {
            elements.voltageEnd.value = '10';
        }
    }
}

/**
 * 計算結果を更新
 */
function updateCalculation() {
    const filterType = getFilterType();

    // シミュレーテッドインダクタの場合
    if (filterType === 'sim-inductor') {
        updateSimInductorCalculation();
        return;
    }

    // RC LPF/HPFの場合
    const r = parseValueWithPrefix(elements.resistance.value);
    const c = parseValueWithPrefix(elements.capacitance.value);

    // 抵抗値の表示を更新
    elements.resistanceValue.textContent = formatWithPrefix(r, 'Ω');

    // 容量値の表示を更新
    elements.capacitanceValue.textContent = formatWithPrefix(c, 'F');

    // エラーチェック
    if (r === null) {
        elements.cutoffFrequency.textContent = '---';
        elements.timeConstant.textContent = '---';
        elements.transitionTime.textContent = '---';
        if (elements.resistance.value.trim() !== '') {
            showError('抵抗値が無効です');
        }
        return;
    }

    if (c === null) {
        elements.cutoffFrequency.textContent = '---';
        elements.timeConstant.textContent = '---';
        elements.transitionTime.textContent = '---';
        if (elements.capacitance.value.trim() !== '') {
            showError('容量値が無効です');
        }
        return;
    }

    clearError();

    // カットオフ周波数を計算・表示
    const fc = calculateCutoffFrequency(r, c);
    elements.cutoffFrequency.textContent = formatWithPrefix(fc, 'Hz');

    // 時定数を計算・表示
    const tau = calculateTimeConstant(r, c);
    elements.timeConstant.textContent = formatWithPrefix(tau, 's');

    // 遷移時間を計算・表示
    const v1 = parseFloat(elements.voltageStart.value);
    const v2 = parseFloat(elements.voltageEnd.value);

    let transitionTime = null;
    if (filterType === 'lpf') {
        transitionTime = calculateRiseTime(tau, v1, v2);
    } else if (filterType === 'hpf') {
        transitionTime = calculateFallTime(tau, v1, v2);
    }

    if (transitionTime !== null) {
        elements.transitionTime.textContent = formatWithPrefix(transitionTime, 's');
    } else {
        elements.transitionTime.textContent = '---';
    }
}

/**
 * シミュレーテッドインダクタの計算結果を更新
 */
function updateSimInductorCalculation() {
    const cin = parseValueWithPrefix(elements.cin.value);
    const cb = parseValueWithPrefix(elements.cb.value);
    const rf = parseValueWithPrefix(elements.rf.value);
    const rb = parseValueWithPrefix(elements.rb.value);

    // パラメータ値の表示を更新
    elements.cinValue.textContent = formatWithPrefix(cin, 'F');
    elements.cbValue.textContent = formatWithPrefix(cb, 'F');
    elements.rfValue.textContent = formatWithPrefix(rf, 'Ω');
    elements.rbValue.textContent = formatWithPrefix(rb, 'Ω');

    // エラーチェック
    if (cin === null || cb === null || rf === null || rb === null) {
        elements.f0Value.textContent = '---';
        elements.qValue.textContent = '---';
        if (elements.simErrorMessage) {
            elements.simErrorMessage.textContent = '有効なパラメータ値を入力してください';
        }
        return;
    }

    if (elements.simErrorMessage) {
        elements.simErrorMessage.textContent = '';
    }

    // 共振周波数を計算: f0 = 1 / (2π√(Cin*Cb*Rb*Rf))
    const f0 = 1 / (2 * Math.PI * Math.sqrt(cin * cb * rb * rf));
    elements.f0Value.textContent = formatWithPrefix(f0, 'Hz');

    // Q値を計算: Q = √(Cb*Rb / (Cin*Rf))
    const Q = Math.sqrt((cb * rb) / (cin * rf));
    elements.qValue.textContent = Q.toFixed(3);
}

// ============================================
// イベントリスナー
// ============================================

/**
 * イベントリスナーを初期化
 */
function initEventListeners() {
    // RC LPF/HPF用パラメータ入力
    elements.resistance.addEventListener('input', updateCalculation);
    elements.capacitance.addEventListener('input', updateCalculation);

    // シミュレーテッドインダクタ用パラメータ入力
    elements.cin.addEventListener('input', updateCalculation);
    elements.cb.addEventListener('input', updateCalculation);
    elements.rf.addEventListener('input', updateCalculation);
    elements.rb.addEventListener('input', updateCalculation);

    // フィルタタイプ変更
    elements.filterTypeLpf.addEventListener('change', function () {
        updateTransitionUI();
        updateCalculation();
    });
    elements.filterTypeHpf.addEventListener('change', function () {
        updateTransitionUI();
        updateCalculation();
    });
    elements.filterTypeSimInductor.addEventListener('change', function () {
        updateTransitionUI();
        updateCalculation();
    });

    // 電圧範囲変更
    elements.voltageStart.addEventListener('input', updateCalculation);
    elements.voltageEnd.addEventListener('input', updateCalculation);

    // ボード線図描画ボタン
    elements.drawButton.addEventListener('click', drawBodePlots);

    // ダウンロードボタン
    elements.downloadButton.addEventListener('click', downloadCharts);

    // Enterキーでボード線図を描画
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
            // input要素にフォーカスがある場合のみ描画
            const activeEl = document.activeElement;
            if (activeEl === elements.resistance ||
                activeEl === elements.capacitance ||
                activeEl === elements.cin ||
                activeEl === elements.cb ||
                activeEl === elements.rf ||
                activeEl === elements.rb) {
                event.preventDefault();
                drawBodePlots();
            }
        }
    });
}

// ============================================
// 初期化
// ============================================

/**
 * アプリケーションを初期化
 */
function init() {
    initEventListeners();
    updateTransitionUI();
    updateCalculation();
}

// DOMContentLoaded後に初期化
document.addEventListener('DOMContentLoaded', init);
