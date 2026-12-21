import numpy as np
# caméra de référence, coordonnées dans l'espace image 1670x940 (vue réduite de ref.png 2672x1504)
W,H=1670,940; F=1950.; CX=835.; CY=470.
H0=1.60; HOR=460.; VPX=835.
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
# plan de la gare (mètres, caméra en 0,0 regardant -Z)
FD=np.array([0.743,-0.669])            # direction de la façade (fuyante vers la droite)
FB=np.array([-8.2,-38.5])              # pied de façade sous le pilier gauche de l entrée
def fac(t): return FB+FD*t
ROOF=[(1.3,3.6,-27.5),(14.3,3.4,-33.4)]   # bord avant de l abri bus
RAIL=[(0.67,-10.9),(0.9,-15.0),(1.26,-17.3),(2.37,-23.1),(3.07,-26.0)]
RAIL2=[(4.6,-31.2),(6.6,-32.8)]
