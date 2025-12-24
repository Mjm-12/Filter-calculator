import schemdraw
import schemdraw.elements as elm

with schemdraw.Drawing() as d:
    d.config(fontsize=16) # font='Microsoft Sans Serif'
    
    # 入力
    elm.Dot(open=True).label('$V_{in}$', loc='left', fontsize=16)
    # C1
    # elm.Line().right(0.5)
    elm.Capacitor().right(2).label('$C_{in}$', loc='top', fontsize=16)
    elm.Dot().label('$p1$',loc='top', fontsize=14)
    pos1 = d.here
    
    elm.Capacitor().right(3).label('$C_{b}$',loc='top', fontsize=16).dot()
    pos2 = d.here

    elm.Resistor().down(2).label('$R_{b}$', loc='bottom', fontsize=16)
    elm.Ground(lead=False)

    elm.Line().right(1).at(pos2)
    Q1 = elm.BjtNpn(circle=True).anchor('base').theta(0).label('$NPN$',loc='right', fontsize=16)

    elm.Line().up(0.5).at(Q1.collector)
    elm.Vdd()

    # elm.EncircleBox([RL, L], padx=0.3, pady=0.5).linestyle('--').linewidth(1).label('Coil', loc='top', fontsize=16)

    elm.Resistor().down(3).label('$R_{f}$', loc='bottom', fontsize=16).at(pos1)
    elm.Line().tox(Q1.emitter).dot()
    pos3 = d.here
    elm.Line().up().toy(Q1.emitter)
    current_pos = d.here
    
    # 出力への線（右方向）
    # elm.Line().right(1.5)
    # elm.Dot(open=True).label('$V_{out}(s)$', loc='right', fontsize=16)
    
    # ノード位置から抵抗を下に配置
    elm.Resistor().down(2).at(pos3).label('$R_{e}$', loc='bot', fontsize=16)
    elm.Vss(lead=False)

    # 保存
    d.save('Sim-Inductor.svg', dpi=300)
    d.save('Sim-Inductor.png', dpi=300)
    print("Sim-Inductor images has been exported.")