import numpy as np
# caméra de référence, coordonnées dans l'espace image 1670x940 (vue réduite de ref.png 2672x1504)
W,H=1670,940; F=1950.; CX=835.; CY=470.
H0=1.54; HOR=474.; VPX=1325.
pitch=-np.arctan((CY-HOR)/F)
yaw=np.arctan((VPX-CX)/F)   # positif : la caméra regarde à gauche de l axe -Z
def R():
    cp,sp=np.cos(pitch),np.sin(pitch); cy,sy=np.cos(yaw),np.sin(yaw)
    Rx=np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])
    Ry=np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])
    return Ry@Rx
C=np.array([0.,H0,0.])
def ray(u,v):
    d=np.array([u-CX,-(v-CY),-F]); return R()@d
def ground(u,v,y=0.):
    d=ray(u,v); t=(y-C[1])/d[1]; return C+t*d
def proj(P):
    P=np.atleast_2d(P)-C; q=P@R()
    return np.stack([CX+F*q[:,0]/-q[:,2], CY-F*q[:,1]/-q[:,2], -q[:,2]],1)
if __name__=='__main__':
    pts=dict(shop_base_near=(372,795),shop_base_mid=(600,725),shop_base_far=(1000,590),door2=(820,665),
      tactile_near=(760,935),tactile_far=(1080,610),rail_near=(1555,930),rail_mid=(1470,770),rail_far=(1345,520),
      man=(1070,635),woman=(1135,632),far_p=(1300,590),aboard=(990,605),bikes=(700,740),lamp=(1525,620),car=(1580,550),
      edge_right=(1660,800))
    for k,(u,v) in pts.items():
        g=ground(u,v); print(f'{k:16s} ({u},{v}) x={g[0]:6.2f} z={g[2]:7.2f}')
