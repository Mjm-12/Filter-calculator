import schemdraw
import schemdraw.elements as elm

with schemdraw.Drawing() as d:
    d.config(fontsize=14, font='Microsoft Sans Serif')
    
    # 入力
    # d += elm.Gap().label('$V_{in}(s)$', loc='center', fontsize=16)
    d += elm.Dot(open=True).label('$V_{in}(s)$', loc='left', fontsize=16)
    
    # 抵抗
    d += elm.Capacitor().right().label('C', loc='top', fontsize=16).dot()
    # d += elm.Line().right(0.5).dot()
    current_pos = d.here
    
    
    # 出力への線（右方向）
    d += elm.Line().right(1.5)
    d += elm.Dot(open=True).label('$V_{out}(s)$', loc='right', fontsize=16)
    # d += elm.Gap().right(1.5).label('$V_{out}(s)$', loc='right', fontsize=16)
    
    # ノード位置からコンデンサを下に配置
    d += elm.Resistor().down(2).at(current_pos).label('R', loc='bot', fontsize=16)
    d += elm.Ground(lead=False)

    # 保存
    d.save('HPF.svg', dpi=300)
    d.save('HPF.png', dpi=300)
    print("HPF-images has been exported.")