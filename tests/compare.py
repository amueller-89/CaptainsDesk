"""Cross-check lexicographic objectives with independent HiGHS linear programs."""
import json,sys,numpy as np
from scipy.optimize import linprog
for idx,case in enumerate(json.load(open(sys.argv[1]))):
    k,n=len(case['keys']),len(case['rows'])
    A=np.hstack([np.array(case['A']),np.eye(k),-np.eye(k)])
    b=case['target']
    def bound(r):
        if r in case['fixed']:return (case['fixed'][r],)*2
        return (0,None)
    bounds=[bound(r) for r in case['rows']]+[(0,None)]*(k*2)
    costs=[[0]*n+case['unfixed']+[0]*k,[0]*n+case['source']+[0]*k,
           [0]*n+case['consume']*2,[0]*(n+k)+case['sink'],[0]*n+case['handlerImport']+case['competing'],
           [0]*n+[1]*k+[0]*k,[1]*n+[0]*(2*k)]
    for j,c in enumerate(costs):
        v=linprog(c,A_eq=A,b_eq=b,bounds=bounds,method='highs')
        # The previous solution is feasible for this pass by construction.
        # HiGHS presolve can misclassify tightly pinned earlier objectives.
        if v.status == 2:
            v=linprog(c,A_eq=A,b_eq=b,bounds=bounds,method='highs',options={'presolve':False})
        assert v.success,(idx,j,v.message)
        assert abs(v.fun-case['cost'][j])<1e-5,(idx,j,v.fun,case['cost'][j])
        A=np.vstack([A,c])
        b=np.append(b,v.fun)
print('All HiGHS comparisons passed')
