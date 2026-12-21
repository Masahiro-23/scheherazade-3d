import numpy as np
# caméra de référence, coordonnées dans l'espace image 1670x940 (vue réduite de ref.png 2672x1504)
W,H=1670,940; F=1950.; CX=835.; CY=470.
H0=1.62; HOR=334.; VPX=742.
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
    pts=dict(woman=(355,762),man=(737,495),tact_near=(660,935),tact_far=(735,455),railR_near=(1000,935),railR_mid=(905,620),railL_near=(20,760),railL_mid=(300,560),car_taxi=(1550,805),car_white=(1250,705),car_far=(1215,510),crosswalk=(1400,640),road_edge=(1060,560))
    for k,(u,v) in pts.items():
        g=ground(u,v); print(f'{k:12s} ({u},{v}) x={g[0]:7.2f} z={g[2]:8.2f}')
    for k,(u,v) in dict(car_taxi=(1550,805),car_white=(1250,705),cross=(1400,640),car_far=(1215,510)).items():
        g=ground(u,v,-5.5); print('road',k,round(g[0],2),round(g[2],2))
