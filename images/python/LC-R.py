import schemdraw
import schemdraw.elements as elm

with schemdraw.Drawing() as d:
    d.config(fontsize=14, font='Microsoft Sans Serif')
    
    # 入力
    elm.Dot(open=True).label('$V_{in}(s)$', loc='left', fontsize=16)
    # 抵抗
    elm.Line().right(0.5)
    RL= elm.Resistor().right(1.5).label('$R_{L}$', loc='top', fontsize=16)
    L = elm.Inductor().right(1.5).label('L', loc='top', fontsize=16)

    elm.EncircleBox([RL, L], padx=0.3, pady=0.5).linestyle('--').linewidth(1).label('Coil', loc='top', fontsize=16)

    elm.Capacitor().right(1.5).label('C', loc='top', fontsize=16)
    elm.Line().right(0.5).dot()
    current_pos = d.here
    
    # 出力への線（右方向）
    elm.Line().right(1.5)
    elm.Dot(open=True).label('$V_{out}(s)$', loc='right', fontsize=16)
    
    # ノード位置から抵抗を下に配置
    elm.Resistor().down(2).at(current_pos).label('R', loc='bot', fontsize=16)
    elm.Ground(lead=False)

    # 保存
    d.save('LC-R.svg', dpi=300)
    d.save('LC-R.png', dpi=300)
    print("LC-R images has been exported.")