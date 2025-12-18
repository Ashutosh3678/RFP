import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { FileText, Download, ArrowLeft, FileCheck, CheckCircle, RefreshCw } from 'lucide-react';
// import { mockRFPs } from '../utils/mockData';
// import { parseProposalText, sampleBackendResponse } from '../utils/proposalParser';
import styles from './FinalResponse.module.css';

const FinalResponse = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const rfpId = searchParams.get('rfp');
    const [rfp, setRfp] = useState(null);
    const [proposalData, setProposalData] = useState(null);
    const [proposalText, setProposalText] = useState('');
    const [activeTab, setActiveTab] = useState('fullProposal');
    const [isRefreshing, setIsRefreshing] = useState(false);

    const tabs = [
        { id: 'fullProposal', label: 'Full Proposal', icon: FileText },
        { id: 'executive', label: 'Executive Summary', icon: FileText },
        { id: 'technical', label: 'Technical Response', icon: FileCheck },
        { id: 'pricing', label: 'Pricing', icon: FileText }
    ];

    useEffect(() => {
        const fetchRFPData = async () => {
            if (!rfpId) return;
            
            try {
                const response = await fetch(`http://localhost:8000/api/rfp/${rfpId}`);
                if (response.ok) {
                    const data = await response.json();
                    
                    // Transform backend data to expected format
                    const transformedRfp = {
                        id: data.rfp_id,
                        title: data.sales_agent?.rfp_title || 'RFP Response',
                        client: 'Client',
                        status: data.status,
                        dueDate: data.sales_agent?.due_date || null,
                        discoveredAt: data.discovered_at,
                        sourceUrl: data.source_url
                    };
                    
                    // Build comprehensive proposal data
                    const transformedProposal = {
                        title: data.sales_agent?.rfp_title || 'Final Proposal',
                        summary: data.sales_agent?.summary || 'Comprehensive proposal for your requirements.',
                        productsRequired: data.sales_agent?.products_required || '',
                        testingRequirements: data.sales_agent?.testing_requirements || '',
                        technicalItems: (data.technical_agent?.matched_skus || []).map(sku => ({
                            item: sku.rfp_requirement,
                            sku: sku.sku_id,
                            match: `${(sku.confidence_score * 100).toFixed(0)}%`,
                            reasoning: sku.justification,
                            specs: sku.matched_specs || ''
                        })),
                        unmappedRequirements: data.technical_agent?.unmapped_requirements || [],
                        commercialItems: [],
                        total: '0.00',
                        assumptions: data.pricing_agent?.assumptions || [],
                        baseCost: data.pricing_agent?.total_base_cost || 0,
                        testingCosts: data.pricing_agent?.testing_costs || 0,
                        logisticsCosts: data.pricing_agent?.logistics_costs || 0
                    };

                    // Process pricing line items
                    if (data.pricing_agent?.line_items) {
                        const lineItems = data.pricing_agent.line_items.map(item => ({
                            description: item.description || item.sku_id || 'Item',
                            qty: item.quantity || 1,
                            unitPrice: item.unit_cost ? `$${item.unit_cost.toFixed(2)}` : 'N/A',
                            total: item.cost ? `$${item.cost.toFixed(2)}` : 'N/A',
                            rawTotal: item.cost || 0
                        }));

                        // Add subtotal row
                        transformedProposal.commercialItems = [
                            ...lineItems,
                            {
                                description: 'Materials Subtotal',
                                qty: '',
                                unitPrice: '',
                                total: `$${transformedProposal.baseCost.toFixed(2)}`,
                                isSubtotal: true
                            }
                        ];

                        // Add testing costs if present
                        if (transformedProposal.testingCosts > 0) {
                            transformedProposal.commercialItems.push({
                                description: 'Testing Services',
                                qty: '',
                                unitPrice: '',
                                total: `$${transformedProposal.testingCosts.toFixed(2)}`
                            });
                        }

                        // Add logistics if present
                        if (transformedProposal.logisticsCosts > 0) {
                            transformedProposal.commercialItems.push({
                                description: 'Logistics & Shipping',
                                qty: '',
                                unitPrice: '',
                                total: `$${transformedProposal.logisticsCosts.toFixed(2)}`
                            });
                        }

                        // Add grand total
                        transformedProposal.total = (data.pricing_agent?.total_estimated_quote || 0).toFixed(2);
                        transformedProposal.commercialItems.push({
                            description: 'GRAND TOTAL (excl. tax)',
                            qty: '',
                            unitPrice: '',
                            total: `$${transformedProposal.total}`,
                            isTotal: true
                        });
                    }
                    
                    setRfp(transformedRfp);
                    setProposalData(transformedProposal);

                    // Fetch the full proposal text (this always gets the latest from file or database)
                    const proposalResponse = await fetch(`http://localhost:8000/api/rfp/${rfpId}/proposal`);
                    if (proposalResponse.ok) {
                        const proposalData = await proposalResponse.json();
                        console.log('Proposal source:', proposalData.source);
                        console.log('Proposal length:', proposalData.proposal_text?.length);
                        setProposalText(proposalData.proposal_text || 'Proposal generation in progress...');
                    } else {
                        setProposalText('Error loading proposal. Please try refreshing.');
                    }
                } else {
                    console.error('Failed to fetch RFP data:', response.statusText);
                }
            } catch (error) {
                console.error('Error fetching RFP data:', error);
            }
        };
        
        fetchRFPData();
    }, [rfpId]);

    const refreshProposal = async () => {
        setIsRefreshing(true);
        try {
            const proposalResponse = await fetch(`http://localhost:8000/api/rfp/${rfpId}/proposal`);
            if (proposalResponse.ok) {
                const proposalData = await proposalResponse.json();
                setProposalText(proposalData.proposal_text || 'Proposal generation in progress...');
                console.log('Proposal refreshed from:', proposalData.source);
            }
        } catch (error) {
            console.error('Error refreshing proposal:', error);
        } finally {
            setIsRefreshing(false);
        }
    };

    if (!rfp) return <div className={styles.loading}>Loading Proposal...</div>;

    const handleDownloadProposal = () => {
        // Create a text version of the full proposal
        let proposalContent = '';
        
        if (proposalData) {
            proposalContent = `
============================================================
FINAL PROPOSAL: ${proposalData.title || rfp.title}
============================================================

Client: ${rfp.client}
RFP ID: ${rfp.id.toUpperCase()}
Date: ${new Date().toLocaleDateString()}
${rfp.dueDate ? `Due Date: ${rfp.dueDate}` : ''}
Source: ${rfp.sourceUrl || 'N/A'}

============================================================
EXECUTIVE SUMMARY
============================================================

${proposalData.summary || 'Comprehensive proposal for ' + rfp.title}

${proposalData.productsRequired ? `
Products Required:
${proposalData.productsRequired}
` : ''}

${proposalData.testingRequirements ? `
Testing Requirements:
${proposalData.testingRequirements}
` : ''}

============================================================
TECHNICAL SOLUTION
============================================================

${proposalData.technicalItems.length > 0 ? proposalData.technicalItems.map((item, i) => `
${i + 1}. ${item.item}
   Recommended SKU: ${item.sku}
   Specification Match: ${item.match}
   ${item.specs ? `Specifications: ${item.specs}` : ''}
   Reasoning: ${item.reasoning}
`).join('\n') : 'No technical items matched.'}

${proposalData.unmappedRequirements && proposalData.unmappedRequirements.length > 0 ? `
Unmapped Requirements:
${proposalData.unmappedRequirements.map((req, i) => `${i + 1}. ${req}`).join('\n')}
` : ''}

============================================================
COMMERCIAL PROPOSAL
============================================================

${proposalData.commercialItems.map(item => {
    if (item.isSubtotal || item.isTotal) {
        return `\n${item.description.padEnd(50)} ${item.total.padStart(15)}`;
    }
    return `${item.description.padEnd(50)} | Qty: ${String(item.qty).padEnd(8)} | ${item.unitPrice.padEnd(12)} | ${item.total}`;
}).join('\n')}

${proposalData.assumptions && proposalData.assumptions.length > 0 ? `
Assumptions & Notes:
${proposalData.assumptions.map((assumption, i) => `${i + 1}. ${assumption}`).join('\n')}
` : ''}

TOTAL PROJECT COST: $${proposalData.total}

============================================================
PAYMENT TERMS
============================================================

Net 30 days from invoice date. Standard delivery terms apply (Ex Works).

============================================================
Generated by Agentic RFP Analyzer
Confidence Score: ${Math.round(proposalData.technicalItems.reduce((acc, item) => acc + parseFloat(item.match), 0) / proposalData.technicalItems.length)}%
============================================================
`;
        }
        
        // Create and download the file
        const blob = new Blob([proposalContent], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Proposal_${rfp.id.toUpperCase()}_${new Date().toISOString().split('T')[0]}.txt`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const renderTabContent = () => {
        switch (activeTab) {
            case 'fullProposal':
                return (
                    <div className={styles.tabContent}>
                        <h2>Complete Proposal Report</h2>
                        <p className={styles.leadParagraph}>
                            This is the complete proposal generated by our AI agents including all technical details, 
                            specifications, and calculations.
                        </p>
                        <div className={styles.terminalOutput}>
                            <pre className={styles.proposalPre}>
                                {proposalText || 'Loading proposal...'}
                            </pre>
                        </div>
                    </div>
                );
            
            case 'executive':
                return (
                    <div className={styles.tabContent}>
                        <h2>Executive Summary</h2>
                        {proposalData && proposalData.summary ? (
                            <p className={styles.leadParagraph}>
                                {proposalData.summary}
                            </p>
                        ) : (
                            <p className={styles.leadParagraph}>
                                We are pleased to submit this comprehensive proposal for the {rfp.title} project 
                                on behalf of {rfp.client}. Our solution demonstrates full compliance with the specified 
                                requirements while delivering exceptional value through our proven product portfolio and 
                                technical expertise.
                            </p>
                        )}
                        <h3>Project Overview</h3>
                        <p>
                            This proposal addresses the technical and commercial requirements outlined in your request 
                            for proposal dated {new Date().toLocaleDateString()}. Our team has conducted a thorough 
                            analysis of your specifications and matched them against our extensive product catalog to 
                            identify optimal solutions.
                        </p>
                        <h3>Key Highlights</h3>
                        <ul className={styles.bulletList}>
                            {proposalData && proposalData.technicalItems.length > 0 ? (
                                <>
                                    <li>{proposalData.technicalItems.length} technical solutions identified</li>
                                    <li>Total project cost: ${proposalData.total || 'TBD'}</li>
                                    <li>Full technical compliance with specified requirements</li>
                                    <li>30-day proposal validity period</li>
                                </>
                            ) : (
                                <>
                                    <li>98% specification match confidence across all line items</li>
                                    <li>Competitive pricing with volume discounts applied</li>
                                    <li>Full technical compliance with industry standards</li>
                                    <li>30-day proposal validity period</li>
                                </>
                            )}
                        </ul>
                    </div>
                );
            
            case 'technical':
                return (
                    <div className={styles.tabContent}>
                        <h2>Technical Response</h2>
                        <p>
                            Based on our automated analysis of your technical requirements, we propose the following 
                            solutions from our qualified vendor partners:
                        </p>
                        {proposalData && proposalData.technicalItems.length > 0 ? (
                            <div className={styles.technicalItems}>
                                {proposalData.technicalItems.map((item, i) => (
                                    <div key={i} className={styles.technicalItem}>
                                        <div className={styles.itemHeader}>
                                            <h3>{item.item}</h3>
                                            <div className={styles.specMatch}>
                                                <span className={styles.matchLabel}>Spec Match:</span>
                                                <span className={`${styles.matchBadge} ${
                                                    parseInt(item.match) >= 80 ? styles.matchHigh :
                                                    parseInt(item.match) >= 50 ? styles.matchMedium :
                                                    styles.matchLow
                                                }`}>
                                                    {item.match}
                                                </span>
                                            </div>
                                        </div>
                                        <div className={styles.itemDetails}>
                                            <p><strong>Recommended SKU:</strong> {item.sku}</p>
                                            <p className={styles.reasoning}><strong>Reasoning:</strong> {item.reasoning}</p>
                                        </div>
                                    </div>
                                ))}
                                {proposalData.unmappedRequirements && proposalData.unmappedRequirements.length > 0 && (
                                    <div className={styles.unmappedSection}>
                                        <h3>Unmapped Requirements</h3>
                                        <p className={styles.infoText}>
                                            The following requirements could not be automatically matched to our product catalog:
                                        </p>
                                        <ul className={styles.unmappedList}>
                                            {proposalData.unmappedRequirements.map((req, i) => (
                                                <li key={i}>{req}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <table className={styles.techTable}>
                                <thead>
                                    <tr>
                                        <th>Item No.</th>
                                        <th>Requirement</th>
                                        <th>Proposed Solution</th>
                                        <th>Specification</th>
                                        <th>Confidence</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rfp.requirements.map((req, i) => (
                                        <tr key={i}>
                                            <td className={styles.itemNo}>{i + 1}</td>
                                            <td>{req.item}</td>
                                            <td>OEM Equivalent Product</td>
                                            <td>{req.spec}</td>
                                            <td><span className={styles.confidenceBadge}>98%</span></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                        <h3>Compliance Statement</h3>
                        <p>
                            All proposed products meet or exceed the technical specifications outlined in your RFP. 
                            Detailed datasheets and compliance certifications are available upon request.
                        </p>
                    </div>
                );
            
            case 'pricing':
                return (
                    <div className={styles.tabContent}>
                        <h2>Commercial Proposal</h2>
                        <p>
                            The following pricing structure reflects current market rates and includes volume-based 
                            discounts where applicable.
                        </p>
                        <table className={styles.pricingTable}>
                            <thead>
                                <tr>
                                    <th>Description</th>
                                    <th>Qty</th>
                                    <th>Unit Price</th>
                                    <th>Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {proposalData && proposalData.commercialItems.length > 0 ? (
                                    <>
                                        {proposalData.commercialItems.map((item, i) => (
                                            <tr key={i} className={
                                                item.isTotal ? styles.totalRow :
                                                item.isSubtotal ? styles.subtotalRow :
                                                item.description.includes('Testing') || item.description.includes('Logistics') ? styles.serviceRow :
                                                ''
                                            }>
                                                <td>{item.description}</td>
                                                <td>{item.qty}</td>
                                                <td>{item.unitPrice}</td>
                                                <td>{item.total}</td>
                                            </tr>
                                        ))}
                                    </>
                                ) : (
                                    <>
                                        {rfp.requirements.map((req, i) => (
                                            <tr key={i}>
                                                <td>{req.item}</td>
                                                <td>1,667</td>
                                                <td>$3.08</td>
                                                <td>$5,134.36</td>
                                            </tr>
                                        ))}
                                        <tr className={styles.subtotalRow}>
                                            <td colSpan={3}>Materials Subtotal</td>
                                            <td>$15,400.00</td>
                                        </tr>
                                        <tr>
                                            <td colSpan={3}>Testing Services</td>
                                            <td>$2,800.00</td>
                                        </tr>
                                        <tr className={styles.totalRow}>
                                            <td colSpan={3}><strong>Grand Total (excl. tax)</strong></td>
                                            <td><strong>$18,200.00</strong></td>
                                        </tr>
                                    </>
                                )}
                            </tbody>
                        {proposalData && proposalData.assumptions && proposalData.assumptions.length > 0 && (
                            <>
                                <h3>Assumptions & Notes</h3>
                                <ul className={styles.bulletList}>
                                    {proposalData.assumptions.map((assumption, i) => (
                                        <li key={i}>{assumption}</li>
                                    ))}
                                </ul>
                            </>
                        )}
                        </table>
                        <h3>Payment Terms</h3>
                        <p>Net 30 days from invoice date. Standard delivery terms apply (Ex Works).</p>
                    </div>
                );{activeTab === 'fullProposal' && (
                        <button 
                            className={styles.secondaryButton} 
                            onClick={refreshProposal}
                            disabled={isRefreshing}
                        >
                            <RefreshCw size={16} className={isRefreshing ? 'animate-spin' : ''} />
                            <span>{isRefreshing ? 'Refreshing...' : 'Refresh Proposal'}</span>
                        </button>
                    )}
                    
            
            default:
                return null;
        }
    };

    return (
        <div className={styles.container}>
            {/* Action Bar */}
            <div className={styles.actionBar}>
                <button onClick={() => navigate('/')} className={styles.backButton}>
                    <ArrowLeft size={18} />
                    <span>Back to Dashboard</span>
                </button>
                <div className={styles.actions}>
                    {activeTab === 'fullProposal' && (
                        <button 
                            className={styles.secondaryButton} 
                            onClick={refreshProposal}
                            disabled={isRefreshing}
                        >
                            <RefreshCw size={16} className={isRefreshing ? 'animate-spin' : ''} />
                            <span>{isRefreshing ? 'Refreshing...' : 'Refresh Proposal'}</span>
                        </button>
                    )}
                    <button className={styles.primaryButton} onClick={handleDownloadProposal}>
                        <Download size={16} />
                        <span>Download Proposal</span>
                    </button>
                </div>
            </div>

            {/* Document Header */}
            <div className={styles.docHeader}>
                <div className={styles.docMeta}>
                    <h1>{rfp.title}</h1>
                    <div className={styles.metaRow}>
                        <span><strong>Client:</strong> {rfp.client}</span>
                        <span><strong>RFP ID:</strong> {rfp.id.toUpperCase()}</span>
                        <span><strong>Date:</strong> {new Date().toLocaleDateString()}</span>
                    </div>
                </div>
                <div className={styles.statusBadge}>
                    <CheckCircle size={16} />
                    <span>Ready for Review</span>
                </div>
            </div>

            {/* Tab Navigation */}
            <div className={styles.tabNav}>
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        className={`${styles.tab} ${activeTab === tab.id ? styles.activeTab : ''}`}
                        onClick={() => setActiveTab(tab.id)}
                    >
                        <tab.icon size={16} />
                        <span>{tab.label}</span>
                    </button>
                ))}
            </div>

            {/* Document Content */}
            <div className={styles.documentWrapper}>
                <div className={styles.document}>
                    {renderTabContent()}
                </div>
            </div>
        </div>
    );
};

export default FinalResponse;
